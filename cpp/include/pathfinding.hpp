#ifndef SMART_CITY_PATHFINDING_HPP
#define SMART_CITY_PATHFINDING_HPP

#include "graph.hpp"

#include <algorithm>
#include <functional>
#include <limits>
#include <queue>
#include <stack>
#include <utility>
#include <vector>

namespace smartcity {

constexpr double INF_COST = std::numeric_limits<double>::infinity();

struct PathResult {
    bool found = false;
    double totalCost = INF_COST;
    int nodesExplored = 0;
    std::vector<int> path;
    std::vector<double> dist;       // Distance/cost from start to each node (INF_COST if unreachable)
    std::vector<int> visitOrder;    // Traversal order (used by BFS/DFS)
};

inline std::vector<int> reconstructPath(int start, int target, const std::vector<int>& parent) {
    std::vector<int> path;
    if (target < 0 || target >= static_cast<int>(parent.size())) {
        return path;
    }
    if (start != target && parent[target] == -1) {
        return path;  // Unreachable
    }
    for (int cur = target; cur != -1; cur = parent[cur]) {
        path.push_back(cur);
        if (cur == start) break;
    }
    std::reverse(path.begin(), path.end());
    if (path.empty() || path.front() != start) {
        return {};
    }
    return path;
}

/**
 * Breadth-First Search (unweighted hop-count shortest path).
 * Note: BFS minimizes number of road segments (hops), NOT weighted travel cost.
 */
inline PathResult bfsPath(const Graph& g, int start, int target = -1) {
    PathResult res;
    int n = g.numNodes();
    if (!g.isValidNode(start)) return res;
    if (target != -1 && !g.isValidNode(target)) return res;

    res.dist.assign(n, INF_COST);
    std::vector<int> parent(n, -1);
    std::vector<bool> visited(n, false);
    std::queue<int> q;

    visited[start] = true;
    res.dist[start] = 0.0;
    q.push(start);

    while (!q.empty()) {
        int u = q.front();
        q.pop();
        res.visitOrder.push_back(u);
        res.nodesExplored++;

        if (u == target) {
            res.found = true;
            break;
        }

        for (const auto& e : g.neighbors(u)) {
            if (!visited[e.to]) {
                visited[e.to] = true;
                res.dist[e.to] = res.dist[u] + 1.0;
                parent[e.to] = u;
                q.push(e.to);
            }
        }
    }

    if (target != -1 && visited[target]) {
        res.found = true;
        res.path = reconstructPath(start, target, parent);
        // Compute actual weighted travel cost along the BFS hop-optimal path for fair comparison
        double weightedCost = 0.0;
        for (size_t i = 0; i + 1 < res.path.size(); ++i) {
            int u = res.path[i];
            int v = res.path[i + 1];
            for (const auto& e : g.neighbors(u)) {
                if (e.to == v) {
                    weightedCost += e.currentWeight;
                    break;
                }
            }
        }
        res.totalCost = weightedCost;
    } else if (target == -1) {
        res.found = true;
        res.totalCost = 0.0;
    }

    return res;
}

/**
 * Iterative Depth-First Search.
 * Uses an explicit stack to avoid call-stack overflow on large graphs (1000+ nodes).
 * Note: DFS does NOT guarantee shortest paths (neither unweighted nor weighted).
 */
inline PathResult dfsPath(const Graph& g, int start, int target = -1) {
    PathResult res;
    int n = g.numNodes();
    if (!g.isValidNode(start)) return res;
    if (target != -1 && !g.isValidNode(target)) return res;

    std::vector<bool> visited(n, false);
    std::vector<int> parent(n, -1);
    std::stack<int> st;
    st.push(start);

    while (!st.empty()) {
        int u = st.top();
        st.pop();

        if (visited[u]) continue;
        visited[u] = true;
        res.visitOrder.push_back(u);
        res.nodesExplored++;

        if (u == target) {
            res.found = true;
            break;
        }

        // Push neighbors in reverse order so traversal matches recursive order
        const auto& nbrs = g.neighbors(u);
        for (auto it = nbrs.rbegin(); it != nbrs.rend(); ++it) {
            if (!visited[it->to]) {
                if (parent[it->to] == -1 && it->to != start) {
                    parent[it->to] = u;
                }
                st.push(it->to);
            }
        }
    }

    if (target != -1 && visited[target]) {
        res.found = true;
        res.path = reconstructPath(start, target, parent);
        double weightedCost = 0.0;
        for (size_t i = 0; i + 1 < res.path.size(); ++i) {
            int u = res.path[i];
            int v = res.path[i + 1];
            for (const auto& e : g.neighbors(u)) {
                if (e.to == v) {
                    weightedCost += e.currentWeight;
                    break;
                }
            }
        }
        res.totalCost = weightedCost;
    } else if (target == -1) {
        res.found = true;
        res.totalCost = 0.0;
    }

    return res;
}

/**
 * Dijkstra's Shortest-Path Algorithm (non-negative edge weights).
 * Uses a binary min-heap priority queue: O((V + E) log V).
 */
inline PathResult dijkstraPath(const Graph& g, int start, int target = -1) {
    PathResult res;
    int n = g.numNodes();
    if (!g.isValidNode(start)) return res;
    if (target != -1 && !g.isValidNode(target)) return res;

    res.dist.assign(n, INF_COST);
    std::vector<int> parent(n, -1);

    using PQItem = std::pair<double, int>;
    std::priority_queue<PQItem, std::vector<PQItem>, std::greater<PQItem>> pq;

    res.dist[start] = 0.0;
    pq.push({0.0, start});

    while (!pq.empty()) {
        auto [d, u] = pq.top();
        pq.pop();

        if (d > res.dist[u]) continue;
        res.nodesExplored++;

        if (u == target) {
            res.found = true;
            break;
        }

        for (const auto& e : g.neighbors(u)) {
            if (e.currentWeight < 0.0) continue;  // Guard against negative weights
            double nd = d + e.currentWeight;
            if (nd < res.dist[e.to]) {
                res.dist[e.to] = nd;
                parent[e.to] = u;
                pq.push({nd, e.to});
            }
        }
    }

    if (target != -1) {
        if (res.dist[target] < INF_COST) {
            res.found = true;
            res.totalCost = res.dist[target];
            res.path = reconstructPath(start, target, parent);
        }
    } else {
        res.found = true;
        res.totalCost = 0.0;
    }

    return res;
}

/**
 * A* Search Algorithm using Euclidean distance heuristic h(u) = dist(u, target).
 * Admissible and consistent whenever edge weights >= Euclidean distance.
 */
inline PathResult astarPath(const Graph& g, int start, int target) {
    PathResult res;
    int n = g.numNodes();
    if (!g.isValidNode(start) || !g.isValidNode(target)) return res;

    res.dist.assign(n, INF_COST);
    std::vector<int> parent(n, -1);
    std::vector<bool> closed(n, false);

    using PQItem = std::pair<double, int>;  // (f = g + h, node)
    std::priority_queue<PQItem, std::vector<PQItem>, std::greater<PQItem>> pq;

    res.dist[start] = 0.0;
    pq.push({g.euclideanDistance(start, target), start});

    while (!pq.empty()) {
        auto [f, u] = pq.top();
        pq.pop();

        if (closed[u]) continue;
        closed[u] = true;
        res.nodesExplored++;

        if (u == target) {
            res.found = true;
            res.totalCost = res.dist[target];
            res.path = reconstructPath(start, target, parent);
            return res;
        }

        for (const auto& e : g.neighbors(u)) {
            if (closed[e.to] || e.currentWeight < 0.0) continue;
            double tentativeG = res.dist[u] + e.currentWeight;
            if (tentativeG < res.dist[e.to]) {
                res.dist[e.to] = tentativeG;
                parent[e.to] = u;
                double h = g.euclideanDistance(e.to, target);
                pq.push({tentativeG + h, e.to});
            }
        }
    }

    return res;
}

}  // namespace smartcity

#endif  // SMART_CITY_PATHFINDING_HPP
