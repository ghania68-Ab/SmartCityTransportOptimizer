#include "../include/graph.hpp"
#include "../include/pathfinding.hpp"

#include <filesystem>
#include <fstream>
#include <iostream>
#include <string>

using namespace smartcity;
namespace fs = std::filesystem;

static std::string resolveDataDir() {
    if (fs::exists("data")) return "data";
    if (fs::exists("../../data")) return "../../data";
    fs::create_directories("data");
    return "data";
}

int main(int argc, char* argv[]) {
    Graph g = Graph::createSampleCity();
    int start = 0;
    int target = 4;

    if (argc >= 2) {
        g = Graph::loadFromEdgeCSV(argv[1]);
    }
    if (argc >= 3) start = std::stoi(argv[2]);
    if (argc >= 4) target = std::stoi(argv[3]);

    PathResult res = bfsPath(g, start, -1);
    PathResult pathToTarget = bfsPath(g, start, target);

    std::string outPath = resolveDataDir() + "/bfs_output.csv";
    std::ofstream file(outPath);
    file << "Node,Distance\n";
    for (int i = 0; i < g.numNodes(); ++i) {
        int d = (res.dist[i] < INF_COST) ? static_cast<int>(res.dist[i]) : -1;
        file << i << "," << d << "\n";
    }
    file.close();

    std::cout << "BFS completed. Results saved to " << outPath << "\n";
    if (pathToTarget.found) {
        std::cout << "BFS path " << start << " -> " << target
                  << " (hops=" << res.dist[target]
                  << ", weighted_cost=" << pathToTarget.totalCost << "): ";
        for (size_t i = 0; i < pathToTarget.path.size(); ++i) {
            std::cout << pathToTarget.path[i] << (i + 1 < pathToTarget.path.size() ? " -> " : "\n");
        }
    } else {
        std::cout << "Target " << target << " unreachable from " << start << ".\n";
    }
    return 0;
}
