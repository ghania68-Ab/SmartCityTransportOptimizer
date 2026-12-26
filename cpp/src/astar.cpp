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
        int n = std::stoi(argv[1]);
        g = Graph::generateRandomCity(n, 4, 42);
        target = n - 1;
    }
    if (argc >= 3) start = std::stoi(argv[2]);
    if (argc >= 4) target = std::stoi(argv[3]);

    PathResult astarRes = astarPath(g, start, target);
    PathResult dijkRes = dijkstraPath(g, start, target);

    std::string outPath = resolveDataDir() + "/astar_output.csv";
    std::ofstream file(outPath);
    file << "Algorithm,Start,Target,Found,Total_Cost,Nodes_Explored\n";
    file << "A*," << start << "," << target << "," << (astarRes.found ? 1 : 0)
         << "," << (astarRes.found ? astarRes.totalCost : -1.0)
         << "," << astarRes.nodesExplored << "\n";
    file << "Dijkstra," << start << "," << target << "," << (dijkRes.found ? 1 : 0)
         << "," << (dijkRes.found ? dijkRes.totalCost : -1.0)
         << "," << dijkRes.nodesExplored << "\n";
    file.close();

    std::cout << "A* completed. Results saved to " << outPath << "\n";
    if (astarRes.found) {
        std::cout << "A* path " << start << " -> " << target
                  << " (cost=" << astarRes.totalCost
                  << ", explored=" << astarRes.nodesExplored
                  << " vs Dijkstra=" << dijkRes.nodesExplored << "): ";
        for (size_t i = 0; i < astarRes.path.size(); ++i) {
            std::cout << astarRes.path[i] << (i + 1 < astarRes.path.size() ? " -> " : "\n");
        }
    } else {
        std::cout << "Target " << target << " unreachable from " << start << ".\n";
    }
    return 0;
}
