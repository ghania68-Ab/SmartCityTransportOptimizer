#ifndef SMART_CITY_DYNAMIC_ROUTING_HPP
#define SMART_CITY_DYNAMIC_ROUTING_HPP

#include "graph.hpp"
#include "pathfinding.hpp"

#include <algorithm>
#include <string>
#include <vector>

namespace smartcity {

struct TrafficUpdate {
    int u;
    int v;
    double multiplier;  // e.g. 2.5 = 150% congestion delay, 100.0 = severe accident/closure
};

struct TrafficScenario {
    std::string name;
    std::string description;
    std::vector<TrafficUpdate> updates;
};

struct DynamicRouteComparison {
    std::string scenarioName;
    PathResult previousRoute;
    PathResult updatedRoute;
    bool routeChanged = false;
    double costDelta = 0.0;
};

/**
 * Dynamic Programming shortest-path recalculation (Bellman-Ford DP).
 *
 * DP State: dp[k][v] = minimum travel cost from start to v using at most k edges.
 * Recurrence:
 *   dp[0][start] = 0, dp[0][v] = INF for v != start
 *   dp[k][v] = min(dp[k-1][v], min_{(u,v) in E} (dp[k-1][u] + w_current(u,v)))
 *
 * Uses space-optimized 1D rolling arrays (prevDp -> currDp) with early termination
 * when an iteration produces no relaxation.
 */
inline PathResult dpDynamicRecalculate(const Graph& g, int start, int target) {
    PathResult res;
    int n = g.numNodes();
    if (!g.isValidNode(start) || !g.isValidNode(target)) return res;

    std::vector<double> prevDp(n, INF_COST);
    std::vector<double> currDp(n, INF_COST);
    std::vector<int> parent(n, -1);

    prevDp[start] = 0.0;
    currDp[start] = 0.0;

    for (int k = 1; k <= n - 1; ++k) {
        bool relaxed = false;
        currDp = prevDp;

        for (int u = 0; u < n; ++u) {
            if (prevDp[u] == INF_COST) continue;
            for (const auto& e : g.neighbors(u)) {
                if (e.currentWeight < 0.0) continue;
                double candidate = prevDp[u] + e.currentWeight;
                if (candidate < currDp[e.to]) {
                    currDp[e.to] = candidate;
                    parent[e.to] = u;
                    relaxed = true;
                }
            }
        }
        res.nodesExplored += n;
        prevDp.swap(currDp);
        if (!relaxed) break;  // Optimal DP fixed-point reached early
    }

    res.dist = std::move(prevDp);
    if (res.dist[target] < INF_COST) {
        res.found = true;
        res.totalCost = res.dist[target];
        res.path = reconstructPath(start, target, parent);
    }
    return res;
}

/**
 * Applies a traffic scenario to the graph by scaling base weights of affected roads.
 */
inline void applyTrafficScenario(Graph& g, const TrafficScenario& scenario) {
    g.resetTrafficWeights();
    for (const auto& upd : scenario.updates) {
        if (!g.isValidNode(upd.u) || !g.isValidNode(upd.v)) continue;
        for (auto& e : g.neighborsMutable(upd.u)) {
            if (e.to == upd.v) {
                e.currentWeight = e.baseWeight * std::max(0.1, upd.multiplier);
            }
        }
    }
}

/**
 * Runs a sequence of traffic scenarios from start to target, recalculating optimal
 * routes via DP and comparing each updated route against the previous route.
 */
inline std::vector<DynamicRouteComparison> simulateDynamicTraffic(
    Graph& g, int start, int target, const std::vector<TrafficScenario>& scenarios) {
    std::vector<DynamicRouteComparison> history;
    g.resetTrafficWeights();
    PathResult prev = dpDynamicRecalculate(g, start, target);

    for (const auto& sc : scenarios) {
        applyTrafficScenario(g, sc);
        PathResult updated = dpDynamicRecalculate(g, start, target);

        DynamicRouteComparison cmp;
        cmp.scenarioName = sc.name;
        cmp.previousRoute = prev;
        cmp.updatedRoute = updated;
        cmp.routeChanged = (prev.path != updated.path);
        if (prev.found && updated.found) {
            cmp.costDelta = updated.totalCost - prev.totalCost;
        }
        history.push_back(cmp);
        prev = updated;
    }

    return history;
}

}  // namespace smartcity

#endif  // SMART_CITY_DYNAMIC_ROUTING_HPP
