#include "../include/dynamic_routing.hpp"
#include "../include/graph.hpp"
#include "../include/pathfinding.hpp"
#include "../include/scheduling.hpp"
#include "../include/tsp.hpp"

#include <chrono>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <vector>

using namespace smartcity;

static std::string joinPath(const std::vector<int>& p) {
    if (p.empty()) return "UNREACHABLE";
    std::ostringstream oss;
    for (size_t i = 0; i < p.size(); ++i) {
        oss << p[i] << (i + 1 < p.size() ? " -> " : "");
    }
    return oss.str();
}

int main() {
    std::cout << "=================================================================\n";
    std::cout << "  SMART CITY TRANSPORTATION OPTIMIZER (DAA CEP Integrated Demo)\n";
    std::cout << "=================================================================\n\n";

    // 1. City Graph & Pathfinding Comparison
    std::cout << "[1] GRAPH REPRESENTATION & PATHFINDING (20-Intersection City)\n";
    Graph city = Graph::generateRandomCity(20, 4, 101);
    int src = 0, dst = 15;

    PathResult rBfs = bfsPath(city, src, dst);
    PathResult rDfs = dfsPath(city, src, dst);
    PathResult rDijk = dijkstraPath(city, src, dst);
    PathResult rAstar = astarPath(city, src, dst);

    std::cout << std::fixed << std::setprecision(2);
    std::cout << "  BFS      : hops=" << rBfs.path.size() - 1
              << ", weighted_cost=" << rBfs.totalCost
              << ", explored=" << rBfs.nodesExplored << " | " << joinPath(rBfs.path) << "\n";
    std::cout << "  DFS      : hops=" << rDfs.path.size() - 1
              << ", weighted_cost=" << rDfs.totalCost
              << ", explored=" << rDfs.nodesExplored << " | " << joinPath(rDfs.path) << "\n";
    std::cout << "  Dijkstra : optimal_cost=" << rDijk.totalCost
              << ", explored=" << rDijk.nodesExplored << " | " << joinPath(rDijk.path) << "\n";
    std::cout << "  A*       : optimal_cost=" << rAstar.totalCost
              << ", explored=" << rAstar.nodesExplored << " | " << joinPath(rAstar.path) << "\n\n";

    // 2. Dynamic Traffic Routing (DP Recalculation)
    std::cout << "[2] DYNAMIC TRAFFIC ROUTING (DP Route Recalculation)\n";
    if (rDijk.path.size() >= 3) {
        int u1 = rDijk.path[0], v1 = rDijk.path[1];
        int u2 = rDijk.path[1], v2 = rDijk.path[2];
        std::vector<TrafficScenario> scenarios = {
            {"FreeFlow", "Normal traffic", {}},
            {"RushHour_Congestion", "3.5x delay on primary segment", {{u1, v1, 3.5}}},
            {"Accident_Closure", "15x closure on second segment", {{u1, v1, 3.5}, {u2, v2, 15.0}}},
            {"Recovery", "Traffic clears to 1.1x", {{u1, v1, 1.1}}}
        };
        auto dynHist = simulateDynamicTraffic(city, src, dst, scenarios);
        for (const auto& cmp : dynHist) {
            std::cout << "  " << std::setw(20) << std::left << cmp.scenarioName
                      << " | Cost: " << std::setw(7) << cmp.previousRoute.totalCost
                      << " -> " << std::setw(7) << cmp.updatedRoute.totalCost
                      << " | Rerouted: " << (cmp.routeChanged ? "YES" : "NO ")
                      << " | Route: " << joinPath(cmp.updatedRoute.path) << "\n";
        }
    }
    city.resetTrafficWeights();
    std::cout << "\n";

    // 3. Vehicle Scheduling & Resource Allocation (Greedy vs DP)
    std::cout << "[3] VEHICLE SCHEDULING (Greedy vs Dynamic Programming)\n";
    SchedulingInstance sched = SchedulingInstance::generateRandom(8, 8, 2025);
    ScheduleResult gRes = greedySchedule(sched);
    ScheduleResult dpRes = dpSchedule(sched);
    std::cout << "  Greedy : feasible=" << (gRes.feasible ? "YES" : "NO")
              << ", total_cost=" << gRes.totalCost
              << ", avg_utilization=" << gRes.avgCapacityUtilization << "%\n";
    std::cout << "  DP     : feasible=" << (dpRes.feasible ? "YES" : "NO")
              << ", total_cost=" << dpRes.totalCost
              << ", avg_utilization=" << dpRes.avgCapacityUtilization << "%\n";
    if (gRes.feasible && dpRes.feasible) {
        std::cout << "  Savings with Optimal DP: " << (gRes.totalCost - dpRes.totalCost) << "\n";
    }
    std::cout << "\n";

    // 4. NP-Complete Subproblem: TSP (Exact Branch & Bound vs Nearest Neighbor)
    std::cout << "[4] TRAVELING SALESMAN PROBLEM (9-Stop Delivery Tour)\n";
    auto tspMat = generateEuclideanTSPMatrix(9, 77);
    TSPResult exactTsp = tspBranchAndBound(tspMat);
    TSPResult approxTsp = tspNearestNeighbor(tspMat, 0);
    double gap = computeApproximationGapPercent(approxTsp.totalCost, exactTsp.totalCost);

    std::cout << "  Branch & Bound   : cost=" << exactTsp.totalCost
              << ", explored=" << exactTsp.nodesExplored
              << ", pruned=" << exactTsp.branchesPruned
              << " | Tour: " << joinPath(exactTsp.tour) << "\n";
    std::cout << "  Nearest Neighbor : cost=" << approxTsp.totalCost
              << ", gap=" << gap << "%"
              << " | Tour: " << joinPath(approxTsp.tour) << "\n";

    return 0;
}
