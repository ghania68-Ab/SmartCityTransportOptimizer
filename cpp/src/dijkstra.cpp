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

    PathResult res = dijkstraPath(g, start, -1);
    PathResult pathRes = dijkstraPath(g, start, target);

    std::string outPath = resolveDataDir() + "/dijkstra_output.csv";
    std::ofstream file(outPath);
    file << "Node,Distance\n";
    for (int i = 0; i < g.numNodes(); ++i) {
        if (res.dist[i] < INF_COST) {
            file << i << "," << res.dist[i] << "\n";
        } else {
            file << i << ",INF\n";
        }
    }
    file.close();

    std::cout << "Dijkstra completed. Results saved to " << outPath << "\n";
    if (pathRes.found) {
        std::cout << "Optimal path " << start << " -> " << target
                  << " (cost=" << pathRes.totalCost
                  << ", explored=" << pathRes.nodesExplored << "): ";
        for (size_t i = 0; i < pathRes.path.size(); ++i) {
            std::cout << pathRes.path[i] << (i + 1 < pathRes.path.size() ? " -> " : "\n");
        }
    } else {
        std::cout << "Target " << target << " unreachable from " << start << ".\n";
    }
    return 0;
}
