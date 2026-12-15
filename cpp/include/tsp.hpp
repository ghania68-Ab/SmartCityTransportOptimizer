#ifndef SMART_CITY_TSP_HPP
#define SMART_CITY_TSP_HPP

#include <algorithm>
#include <cmath>
#include <limits>
#include <random>
#include <stdexcept>
#include <string>
#include <vector>

namespace smartcity {

constexpr double INF_TSP = std::numeric_limits<double>::infinity();

struct TSPResult {
    std::string algorithm;
    bool valid = false;
    double totalCost = INF_TSP;
    std::vector<int> tour;  // Starts and ends at city 0 (size N + 1)
    long long nodesExplored = 0;
    long long branchesPruned = 0;
};

inline void validateTSPMatrix(const std::vector<std::vector<double>>& dist) {
    int n = static_cast<int>(dist.size());
    if (n < 1) {
        throw std::invalid_argument("TSP requires at least 1 city.");
    }
    for (int i = 0; i < n; ++i) {
        if (static_cast<int>(dist[i].size()) != n) {
            throw std::invalid_argument("TSP distance matrix must be square.");
        }
        for (int j = 0; j < n; ++j) {
            if (dist[i][j] < 0.0) {
                throw std::invalid_argument("TSP edge weights must be non-negative.");
            }
        }
    }
}

/**
 * Generates a reproducible symmetric Euclidean TSP distance matrix for n cities.
 */
inline std::vector<std::vector<double>> generateEuclideanTSPMatrix(int n, unsigned int seed = 42) {
    if (n < 1) {
        throw std::invalid_argument("Number of cities must be >= 1.");
    }
    std::mt19937 rng(seed);
    std::uniform_real_distribution<double> coordDist(0.0, 500.0);
    std::vector<double> x(n), y(n);
    for (int i = 0; i < n; ++i) {
        x[i] = coordDist(rng);
        y[i] = coordDist(rng);
    }
    std::vector<std::vector<double>> mat(n, std::vector<double>(n, 0.0));
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < n; ++j) {
            if (i != j) {
                double dx = x[i] - x[j];
                double dy = y[i] - y[j];
                mat[i][j] = std::round(std::sqrt(dx * dx + dy * dy) * 100.0) / 100.0;
            }
        }
    }
    return mat;
}

/**
 * Approximate TSP: Nearest Neighbor Heuristic.
 * Time: O(N^2), Space: O(N).
 * Note: Nearest Neighbor does not guarantee a constant-factor worst-case approximation
 * ratio on general graphs, but runs in quadratic time and is practical for large N.
 */
inline TSPResult tspNearestNeighbor(const std::vector<std::vector<double>>& dist, int start = 0) {
    validateTSPMatrix(dist);
    int n = static_cast<int>(dist.size());
    if (start < 0 || start >= n) {
        throw std::out_of_range("TSP start city out of range.");
    }

    TSPResult res;
    res.algorithm = "NearestNeighbor";
    if (n == 1) {
        res.valid = true;
        res.totalCost = 0.0;
        res.tour = {0, 0};
        res.nodesExplored = 1;
        return res;
    }

    std::vector<bool> visited(n, false);
    res.tour.push_back(start);
    visited[start] = true;
    double cost = 0.0;
    int curr = start;

    for (int step = 1; step < n; ++step) {
        int nextCity = -1;
        double bestEdge = INF_TSP;
        for (int j = 0; j < n; ++j) {
            res.nodesExplored++;
            if (!visited[j] && dist[curr][j] < bestEdge) {
                bestEdge = dist[curr][j];
                nextCity = j;
            }
        }
        if (nextCity == -1 || bestEdge >= INF_TSP) {
            return res;  // Incomplete graph, no Hamiltonian cycle
        }
        visited[nextCity] = true;
        res.tour.push_back(nextCity);
        cost += bestEdge;
        curr = nextCity;
    }

    if (dist[curr][start] >= INF_TSP) {
        return res;
    }
    cost += dist[curr][start];
    res.tour.push_back(start);
    res.totalCost = cost;
    res.valid = true;
    return res;
}

namespace detail {
inline void tspBnBHelper(
    const std::vector<std::vector<double>>& dist,
    const std::vector<double>& minOut,
    int curr,
    int depth,
    double currCost,
    double remainingMinSum,
    std::vector<bool>& visited,
    std::vector<int>& currPath,
    TSPResult& best) {
    int n = static_cast<int>(dist.size());
    best.nodesExplored++;

    if (depth == n) {
        double returnCost = dist[curr][0];
        if (returnCost < INF_TSP) {
            double total = currCost + returnCost;
            if (total < best.totalCost) {
                best.totalCost = total;
                best.tour = currPath;
                best.tour.push_back(0);
                best.valid = true;
            }
        }
        return;
    }

    // Lower bound: currCost + sum of minimum outgoing edges of curr and all unvisited cities
    double lowerBound = currCost + remainingMinSum;
    if (lowerBound >= best.totalCost) {
        best.branchesPruned++;
        return;
    }

    // Order candidates by edge weight ascending to find tight upper bounds earlier
    std::vector<std::pair<double, int>> candidates;
    candidates.reserve(n - depth);
    for (int next = 0; next < n; ++next) {
        if (!visited[next] && dist[curr][next] < INF_TSP) {
            candidates.push_back({dist[curr][next], next});
        }
    }
    std::sort(candidates.begin(), candidates.end());

    for (const auto& [edgeW, next] : candidates) {
        double nextCost = currCost + edgeW;
        double nextRemSum = remainingMinSum - minOut[curr];
        if (nextCost + nextRemSum >= best.totalCost) {
            best.branchesPruned++;
            continue;
        }
        visited[next] = true;
        currPath.push_back(next);
        tspBnBHelper(dist, minOut, next, depth + 1, nextCost, nextRemSum, visited, currPath, best);
        currPath.pop_back();
        visited[next] = false;
    }
}
}  // namespace detail

/**
 * Exact TSP: Branch and Bound with admissible minimum-outgoing-edge lower bound.
 * Warm-started with Nearest Neighbor upper bound for faster pruning.
 * Worst-case Time: O(N!), Space: O(N).
 */
inline TSPResult tspBranchAndBound(const std::vector<std::vector<double>>& dist) {
    validateTSPMatrix(dist);
    int n = static_cast<int>(dist.size());

    TSPResult best;
    best.algorithm = "BranchAndBound";
    if (n == 1) {
        best.valid = true;
        best.totalCost = 0.0;
        best.tour = {0, 0};
        best.nodesExplored = 1;
        return best;
    }

    // Precompute minimum outgoing edge from each city for admissible lower bound
    std::vector<double> minOut(n, INF_TSP);
    double totalMinOut = 0.0;
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < n; ++j) {
            if (i != j && dist[i][j] < minOut[i]) {
                minOut[i] = dist[i][j];
            }
        }
        if (minOut[i] >= INF_TSP) {
            return best;  // Disconnected city
        }
        totalMinOut += minOut[i];
    }

    // Warm start upper bound using Nearest Neighbor
    TSPResult nn = tspNearestNeighbor(dist, 0);
    if (nn.valid) {
        best.valid = true;
        best.totalCost = nn.totalCost;
        best.tour = nn.tour;
    }

    std::vector<bool> visited(n, false);
    std::vector<int> currPath;
    currPath.reserve(n + 1);
    visited[0] = true;
    currPath.push_back(0);

    detail::tspBnBHelper(dist, minOut, 0, 1, 0.0, totalMinOut, visited, currPath, best);
    return best;
}

inline double computeApproximationGapPercent(double approxCost, double exactCost) {
    if (exactCost <= 0.0 || approxCost >= INF_TSP || exactCost >= INF_TSP) return 0.0;
    return ((approxCost - exactCost) / exactCost) * 100.0;
}

}  // namespace smartcity

#endif  // SMART_CITY_TSP_HPP
