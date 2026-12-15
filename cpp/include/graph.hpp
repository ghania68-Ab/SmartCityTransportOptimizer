#ifndef SMART_CITY_GRAPH_HPP
#define SMART_CITY_GRAPH_HPP

#include <cmath>
#include <fstream>
#include <iomanip>
#include <limits>
#include <random>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

namespace smartcity {

struct Edge {
    int to;
    double baseWeight;     // Normal travel time / cost (non-negative)
    double currentWeight;  // Dynamic travel time / cost under traffic
};

struct NodeCoord {
    double x = 0.0;
    double y = 0.0;
};

/**
 * Weighted directed graph representing a city road network.
 * Nodes = intersections (0 .. n-1), Edges = directed roads with travel costs.
 * Optional 2D coordinates support an admissible Euclidean heuristic for A*.
 */
class Graph {
public:
    explicit Graph(int numNodes = 0)
        : n_(numNodes), adj_(numNodes), coords_(numNodes) {
        if (numNodes < 0) {
            throw std::invalid_argument("Number of nodes cannot be negative.");
        }
    }

    int numNodes() const { return n_; }

    bool isValidNode(int u) const { return u >= 0 && u < n_; }

    int numEdges() const {
        int count = 0;
        for (const auto& edges : adj_) {
            count += static_cast<int>(edges.size());
        }
        return count;
    }

    void setCoord(int u, double x, double y) {
        if (!isValidNode(u)) {
            throw std::out_of_range("Node index out of range in setCoord.");
        }
        coords_[u] = {x, y};
    }

    NodeCoord getCoord(int u) const {
        if (!isValidNode(u)) {
            throw std::out_of_range("Node index out of range in getCoord.");
        }
        return coords_[u];
    }

    void addEdge(int u, int v, double weight) {
        if (!isValidNode(u) || !isValidNode(v)) {
            throw std::out_of_range("Node index out of range in addEdge.");
        }
        if (weight < 0.0) {
            throw std::invalid_argument("Edge weight must be non-negative.");
        }
        adj_[u].push_back({v, weight, weight});
    }

    const std::vector<Edge>& neighbors(int u) const {
        if (!isValidNode(u)) {
            throw std::out_of_range("Node index out of range in neighbors.");
        }
        return adj_[u];
    }

    std::vector<Edge>& neighborsMutable(int u) {
        if (!isValidNode(u)) {
            throw std::out_of_range("Node index out of range in neighborsMutable.");
        }
        return adj_[u];
    }

    /**
     * Euclidean distance between two intersections.
     * When edge weights are >= Euclidean distance (e.g., travel cost = distance * road_factor,
     * road_factor >= 1.0), this heuristic is both admissible and consistent for A*.
     */
    double euclideanDistance(int u, int v) const {
        if (!isValidNode(u) || !isValidNode(v)) {
            return 0.0;
        }
        double dx = coords_[u].x - coords_[v].x;
        double dy = coords_[u].y - coords_[v].y;
        return std::sqrt(dx * dx + dy * dy);
    }

    bool updateEdgeWeight(int u, int v, double newWeight) {
        if (!isValidNode(u) || !isValidNode(v)) {
            return false;
        }
        if (newWeight < 0.0) {
            throw std::invalid_argument("Updated edge weight must be non-negative.");
        }
        bool updated = false;
        for (auto& e : adj_[u]) {
            if (e.to == v) {
                e.currentWeight = newWeight;
                updated = true;
            }
        }
        return updated;
    }

    void resetTrafficWeights() {
        for (auto& edges : adj_) {
            for (auto& e : edges) {
                e.currentWeight = e.baseWeight;
            }
        }
    }

    /**
     * Generates a reproducible directed weighted city graph with n intersections.
     * Edge weights are >= Euclidean distance between endpoints so A* with Euclidean
     * heuristic is guaranteed admissible and consistent.
     */
    static Graph generateRandomCity(int n, int avgOutDegree = 3, unsigned int seed = 42) {
        if (n < 0) {
            throw std::invalid_argument("Graph size cannot be negative.");
        }
        Graph g(n);
        if (n == 0) return g;

        std::mt19937 rng(seed);
        std::uniform_real_distribution<double> coordDist(0.0, 1000.0);
        std::uniform_real_distribution<double> factorDist(1.05, 1.60);
        std::uniform_int_distribution<int> nodeDist(0, n - 1);

        for (int i = 0; i < n; ++i) {
            g.setCoord(i, coordDist(rng), coordDist(rng));
        }

        if (n == 1) return g;

        // Ensure weak/strong backbone connectivity (directed cycle 0->1->...->n-1->0)
        for (int i = 0; i < n; ++i) {
            int next = (i + 1) % n;
            double w = g.euclideanDistance(i, next) * factorDist(rng);
            if (w < 1.0) w = 1.0;
            g.addEdge(i, next, w);
        }

        // Add additional directed roads up to avgOutDegree
        for (int u = 0; u < n; ++u) {
            int extra = std::max(0, avgOutDegree - 1);
            for (int k = 0; k < extra; ++k) {
                int v = nodeDist(rng);
                if (v == u) continue;
                double w = g.euclideanDistance(u, v) * factorDist(rng);
                if (w < 1.0) w = 1.0;
                g.addEdge(u, v, w);
            }
        }
        return g;
    }

    /**
     * Builds the classic 5-node directed weighted graph from the original repository
     * (preserving backward compatibility with senior's baseline dataset).
     */
    static Graph createSampleCity() {
        Graph g(5);
        g.setCoord(0, 0.0, 0.0);
        g.setCoord(1, 2.0, 4.0);
        g.setCoord(2, 2.5, 0.5);
        g.setCoord(3, 4.5, 4.5);
        g.setCoord(4, 5.0, 1.0);

        g.addEdge(0, 1, 10.0);
        g.addEdge(0, 2, 3.0);
        g.addEdge(1, 2, 1.0);
        g.addEdge(1, 3, 2.0);
        g.addEdge(2, 1, 4.0);
        g.addEdge(2, 3, 8.0);
        g.addEdge(2, 4, 2.0);
        g.addEdge(3, 4, 7.0);
        g.addEdge(4, 3, 9.0);
        return g;
    }

    static Graph loadFromEdgeCSV(const std::string& filepath) {
        std::ifstream in(filepath);
        if (!in.is_open()) {
            throw std::runtime_error("Could not open graph CSV file: " + filepath);
        }
        std::string line;
        int maxNode = -1;
        struct RawEdge { int u, v; double w; };
        std::vector<RawEdge> edges;

        while (std::getline(in, line)) {
            if (line.empty() || line[0] == '#') continue;
            // Skip header if non-numeric
            if (!std::isdigit(static_cast<unsigned char>(line[0]))) continue;
            std::stringstream ss(line);
            std::string su, sv, sw;
            if (std::getline(ss, su, ',') && std::getline(ss, sv, ',') && std::getline(ss, sw, ',')) {
                int u = std::stoi(su);
                int v = std::stoi(sv);
                double w = std::stod(sw);
                maxNode = std::max(maxNode, std::max(u, v));
                edges.push_back({u, v, w});
            }
        }
        Graph g(maxNode + 1);
        for (const auto& e : edges) {
            g.addEdge(e.u, e.v, e.w);
        }
        return g;
    }

private:
    int n_;
    std::vector<std::vector<Edge>> adj_;
    std::vector<NodeCoord> coords_;
};

}  // namespace smartcity

#endif  // SMART_CITY_GRAPH_HPP
