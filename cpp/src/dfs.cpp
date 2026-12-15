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

    if (argc >= 2) {
        g = Graph::loadFromEdgeCSV(argv[1]);
    }
    if (argc >= 3) start = std::stoi(argv[2]);

    PathResult res = dfsPath(g, start, -1);

    std::string outPath = resolveDataDir() + "/dfs_output.csv";
    std::ofstream file(outPath);
    file << "Visit_Order\n";
    for (int node : res.visitOrder) {
        file << node << "\n";
    }
    file.close();

    std::cout << "DFS completed. Visited " << res.visitOrder.size()
              << " nodes. Results saved to " << outPath << "\n";
    return 0;
}
