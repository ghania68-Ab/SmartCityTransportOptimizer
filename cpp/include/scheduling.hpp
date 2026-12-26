#ifndef SMART_CITY_SCHEDULING_HPP
#define SMART_CITY_SCHEDULING_HPP

#include <algorithm>
#include <limits>
#include <numeric>
#include <random>
#include <stdexcept>
#include <string>
#include <vector>

namespace smartcity {

constexpr double INF_ASSIGN = 1e15;

struct Vehicle {
    int id = 0;
    int capacity = 0;
    int startNode = 0;
    bool available = true;
};

struct TransportRoute {
    int id = 0;
    int originNode = 0;
    int destNode = 0;
    int passengerDemand = 0;
    double routeCost = 0.0;
};

struct SchedulingInstance {
    std::vector<Vehicle> vehicles;
    std::vector<TransportRoute> routes;
    // costMatrix[v][r] = operational cost of assigning vehicle v to route r (INF_ASSIGN if infeasible)
    std::vector<std::vector<double>> costMatrix;

    static SchedulingInstance fromVehiclesAndRoutes(
        const std::vector<Vehicle>& vehicles,
        const std::vector<TransportRoute>& routes,
        const std::vector<std::vector<double>>& dispatchMatrix) {
        SchedulingInstance inst;
        inst.vehicles = vehicles;
        inst.routes = routes;
        int V = static_cast<int>(vehicles.size());
        int R = static_cast<int>(routes.size());
        inst.costMatrix.assign(V, std::vector<double>(R, INF_ASSIGN));

        for (int v = 0; v < V; ++v) {
            if (!vehicles[v].available) continue;
            for (int r = 0; r < R; ++r) {
                if (vehicles[v].capacity < routes[r].passengerDemand) continue;
                double dispatch = dispatchMatrix[v][r];
                inst.costMatrix[v][r] = dispatch + routes[r].routeCost;
            }
        }
        return inst;
    }

    static SchedulingInstance generateRandom(int numVehicles, int numRoutes, unsigned int seed = 42) {
        if (numVehicles < 0 || numRoutes < 0) {
            throw std::invalid_argument("Vehicle and route counts cannot be negative.");
        }
        std::mt19937 rng(seed);
        std::uniform_int_distribution<int> capDist(35, 65);
        std::uniform_int_distribution<int> demDist(10, 35);
        std::uniform_real_distribution<double> costDist(10.0, 100.0);

        std::vector<Vehicle> vehicles(numVehicles);
        for (int v = 0; v < numVehicles; ++v) {
            vehicles[v] = {v, capDist(rng), v, true};
        }
        std::vector<TransportRoute> routes(numRoutes);
        for (int r = 0; r < numRoutes; ++r) {
            routes[r] = {r, r, (r + 1) % std::max(1, numRoutes), demDist(rng), costDist(rng)};
        }
        std::vector<std::vector<double>> dispatch(numVehicles, std::vector<double>(numRoutes));
        for (int v = 0; v < numVehicles; ++v) {
            for (int r = 0; r < numRoutes; ++r) {
                dispatch[v][r] = costDist(rng);
            }
        }
        return fromVehiclesAndRoutes(vehicles, routes, dispatch);
    }
};

struct ScheduleResult {
    std::string algorithm;
    bool feasible = false;
    double totalCost = INF_ASSIGN;
    int routesAssigned = 0;
    double avgCapacityUtilization = 0.0;
    std::vector<int> vehicleForRoute;  // vehicleForRoute[r] = v, or -1 if unassigned
    long long statesExplored = 0;
};

inline double computeUtilization(const SchedulingInstance& inst, const std::vector<int>& vehicleForRoute) {
    double sumUtil = 0.0;
    int count = 0;
    for (size_t r = 0; r < vehicleForRoute.size(); ++r) {
        int v = vehicleForRoute[r];
        if (v >= 0 && inst.vehicles[v].capacity > 0) {
            sumUtil += static_cast<double>(inst.routes[r].passengerDemand) / inst.vehicles[v].capacity;
            count++;
        }
    }
    return count > 0 ? (sumUtil / count) * 100.0 : 0.0;
}

/**
 * Greedy Vehicle Scheduling:
 * Processes routes in descending order of passenger demand (hardest-to-fit first),
 * assigning each route to the available, capacity-sufficient vehicle with minimum cost.
 * Time: O(R log R + R * V), Space: O(V + R).
 */
inline ScheduleResult greedySchedule(const SchedulingInstance& inst) {
    ScheduleResult res;
    res.algorithm = "Greedy";
    int V = static_cast<int>(inst.vehicles.size());
    int R = static_cast<int>(inst.routes.size());
    res.vehicleForRoute.assign(R, -1);

    if (R == 0) {
        res.feasible = true;
        res.totalCost = 0.0;
        return res;
    }
    if (V == 0) return res;

    std::vector<int> routeOrder(R);
    std::iota(routeOrder.begin(), routeOrder.end(), 0);
    std::sort(routeOrder.begin(), routeOrder.end(), [&](int a, int b) {
        return inst.routes[a].passengerDemand > inst.routes[b].passengerDemand;
    });

    std::vector<bool> vehicleUsed(V, false);
    double total = 0.0;
    int assigned = 0;

    for (int r : routeOrder) {
        double bestCost = INF_ASSIGN;
        int bestV = -1;
        for (int v = 0; v < V; ++v) {
            res.statesExplored++;
            if (!vehicleUsed[v] && inst.costMatrix[v][r] < bestCost) {
                bestCost = inst.costMatrix[v][r];
                bestV = v;
            }
        }
        if (bestV != -1) {
            vehicleUsed[bestV] = true;
            res.vehicleForRoute[r] = bestV;
            total += bestCost;
            assigned++;
        }
    }

    res.routesAssigned = assigned;
    res.feasible = (assigned == R);
    res.totalCost = res.feasible ? total : INF_ASSIGN;
    res.avgCapacityUtilization = computeUtilization(inst, res.vehicleForRoute);
    return res;
}

/**
 * Exact Dynamic Programming Vehicle Scheduling (Bitmask DP):
 * State: dp[r][mask] = minimum cost to assign routes r .. R-1 using unassigned vehicles in mask.
 * Reconstructs the exact optimal vehicle assignment for every route.
 * Time: O(R * V * 2^V), Space: O(R * 2^V).
 */
inline ScheduleResult dpSchedule(const SchedulingInstance& inst) {
    ScheduleResult res;
    res.algorithm = "DynamicProgramming";
    int V = static_cast<int>(inst.vehicles.size());
    int R = static_cast<int>(inst.routes.size());
    res.vehicleForRoute.assign(R, -1);

    if (R == 0) {
        res.feasible = true;
        res.totalCost = 0.0;
        return res;
    }
    if (V == 0 || R > V) return res;
    if (V > 18) {
        throw std::invalid_argument("Bitmask DP supports at most 18 vehicles for exact scheduling.");
    }

    int numMasks = 1 << V;
    std::vector<std::vector<double>> dp(R + 1, std::vector<double>(numMasks, INF_ASSIGN));
    std::vector<std::vector<int>> choice(R, std::vector<int>(numMasks, -1));

    for (int mask = 0; mask < numMasks; ++mask) {
        dp[R][mask] = 0.0;
    }

    for (int r = R - 1; r >= 0; --r) {
        for (int mask = 0; mask < numMasks; ++mask) {
            res.statesExplored++;
            double best = INF_ASSIGN;
            int bestV = -1;
            for (int v = 0; v < V; ++v) {
                if (mask & (1 << v)) continue;
                double c = inst.costMatrix[v][r];
                if (c >= INF_ASSIGN) continue;
                double sub = dp[r + 1][mask | (1 << v)];
                if (sub < INF_ASSIGN && c + sub < best) {
                    best = c + sub;
                    bestV = v;
                }
            }
            dp[r][mask] = best;
            choice[r][mask] = bestV;
        }
    }

    if (dp[0][0] < INF_ASSIGN) {
        res.feasible = true;
        res.totalCost = dp[0][0];
        res.routesAssigned = R;
        int mask = 0;
        for (int r = 0; r < R; ++r) {
            int v = choice[r][mask];
            res.vehicleForRoute[r] = v;
            if (v != -1) mask |= (1 << v);
        }
        res.avgCapacityUtilization = computeUtilization(inst, res.vehicleForRoute);
    }

    return res;
}

}  // namespace smartcity

#endif  // SMART_CITY_SCHEDULING_HPP
