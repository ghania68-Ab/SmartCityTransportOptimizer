#include "../include/dynamic_routing.hpp"
#include "../include/graph.hpp"

#include <filesystem>
#include <fstream>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

using namespace smartcity;
namespace fs = std::filesystem;

static std::string resolveDataDir() {
    if (fs::exists("data")) return "data";
    if (fs::exists("../../data")) return "../../data";
    fs::create_directories("data");
    return "data";
}

static std::string formatPath(const std::vector<int>& path) {
    if (path.empty()) return "NONE";
    std::ostringstream oss;
    for (size_t i = 0; i < path.size(); ++i) {
        oss << path[i] << (i + 1 < path.size() ? "->" : "");
    }
    return oss.str();
}

int main() {
    // 6-node city corridor with primary expressway (0->1->3->5) and alternate arterial (0->2->4->5)
    Graph g(6);
    g.setCoord(0, 0, 0);
    g.setCoord(1, 2, 1);
    g.setCoord(2, 1, -2);
    g.setCoord(3, 4, 1);
    g.setCoord(4, 3, -2);
    g.setCoord(5, 6, 0);

    g.addEdge(0, 1, 4.0);
    g.addEdge(1, 3, 4.0);
    g.addEdge(3, 5, 4.0);  // Baseline best path: 0->1->3->5 (cost = 12)

    g.addEdge(0, 2, 5.0);
    g.addEdge(2, 4, 5.0);
    g.addEdge(4, 5, 5.0);  // Alternate bypass: 0->2->4->5 (cost = 15)
    g.addEdge(1, 4, 6.0);
    g.addEdge(2, 3, 7.0);

    std::vector<TrafficScenario> scenarios = {
        {"Baseline_FreeFlow", "Normal uncongested traffic conditions", {}},
        {"Morning_Rush_Hour", "Heavy congestion (3.0x) on primary expressway 1->3", {{1, 3, 3.0}}},
        {"Accident_RoadClosure", "Severe accident (10.0x) on 1->3 and moderate slowdown (1.5x) on 2->4", {{1, 3, 10.0}, {2, 4, 1.5}}},
        {"Traffic_Recovery", "Expressway 1->3 partially clears (1.2x); 0->1 remains busy (1.3x)", {{1, 3, 1.2}, {0, 1, 1.3}}}
    };

    auto history = simulateDynamicTraffic(g, 0, 5, scenarios);

    std::string dataDir = resolveDataDir();
    std::string outPath = dataDir + "/dynamic_routing.csv";
    std::ofstream file(outPath);
    file << "Round,Scenario,Prev_Path,Prev_Cost,Updated_Path,Updated_Cost,Route_Changed,Cost_Delta\n";

    std::string nodeOutPath = dataDir + "/dynamic_routing_nodes.csv";
    std::ofstream nodeFile(nodeOutPath);
    nodeFile << "Round,Scenario,Node,Distance\n";

    for (size_t i = 0; i < history.size(); ++i) {
        const auto& cmp = history[i];
        int round = static_cast<int>(i) + 1;
        file << round << "," << cmp.scenarioName << ","
             << formatPath(cmp.previousRoute.path) << "," << cmp.previousRoute.totalCost << ","
             << formatPath(cmp.updatedRoute.path) << "," << cmp.updatedRoute.totalCost << ","
             << (cmp.routeChanged ? "YES" : "NO") << "," << cmp.costDelta << "\n";

        for (int u = 0; u < g.numNodes(); ++u) {
            nodeFile << round << "," << cmp.scenarioName << "," << u << ","
                     << cmp.updatedRoute.dist[u] << "\n";
        }

        std::cout << "[Round " << round << " - " << cmp.scenarioName << "] "
                  << "Prev: " << formatPath(cmp.previousRoute.path) << " (" << cmp.previousRoute.totalCost << ") -> "
                  << "Updated: " << formatPath(cmp.updatedRoute.path) << " (" << cmp.updatedRoute.totalCost << ") "
                  << "| Changed: " << (cmp.routeChanged ? "YES" : "NO") << "\n";
    }

    file.close();
    nodeFile.close();
    std::cout << "Dynamic routing (DP recalculation) results saved to " << outPath << "\n";
    return 0;
}
