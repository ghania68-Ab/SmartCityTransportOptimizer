#include "../include/dynamic_routing.hpp"
#include "../include/graph.hpp"
#include "../include/pathfinding.hpp"

#include <cctype>
#include <iomanip>
#include <iostream>
#include <string>
#include <vector>

using namespace smartcity;

static std::string toLower(std::string s) {
    for (char& c : s) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return s;
}

static int resolveCity(const std::string& input, const std::vector<std::string>& names) {
    std::string low = toLower(input);
    for (size_t i = 0; i < names.size(); ++i) {
        if (toLower(names[i]) == low) return static_cast<int>(i);
    }
    try {
        int idx = std::stoi(input);
        if (idx >= 0 && idx < static_cast<int>(names.size())) return idx;
    } catch (...) {}
    return -1;
}

static void printNamedPath(const std::vector<int>& path, const std::vector<std::string>& names) {
    if (path.empty()) { std::cout << "UNREACHABLE"; return; }
    for (size_t i = 0; i < path.size(); ++i) {
        std::cout << names[path[i]] << (i + 1 < path.size() ? " -> " : "");
    }
}

int main() {
    std::vector<std::string> cities = {
        "Quetta", "Sibi", "Sukkur", "Hyderabad", "Karachi",
        "Gwadar", "Multan", "Lahore", "Islamabad", "Peshawar"
    };

    Graph net(static_cast<int>(cities.size()));
    net.setCoord(0, 0, 300);    net.setCoord(1, 120, 260);
    net.setCoord(2, 220, 180);  net.setCoord(3, 180, 50);
    net.setCoord(4, 100, 0);    net.setCoord(5, -250, 0);
    net.setCoord(6, 420, 310);  net.setCoord(7, 620, 440);
    net.setCoord(8, 560, 560);  net.setCoord(9, 450, 600);

    auto addRoad = [&](int u, int v, double km) {
        net.addEdge(u, v, km);
        net.addEdge(v, u, km);
    };

    addRoad(0, 1, 165); addRoad(1, 2, 230); addRoad(2, 3, 330); addRoad(3, 4, 165);
    addRoad(0, 5, 650); addRoad(5, 4, 620); addRoad(0, 4, 690); addRoad(0, 6, 590);
    addRoad(2, 6, 440); addRoad(6, 7, 340); addRoad(7, 8, 375); addRoad(8, 9, 185);
    addRoad(0, 8, 890);

    std::cout << "=== SMART CITY / INTER-CITY TRANSPORT OPTIMIZER (LIVE DEMO) ===\n";
    for (size_t i = 0; i < cities.size(); ++i) {
        std::cout << "  [" << i << "] " << cities[i] << "\n";
    }

    while (true) {
        std::string sIn, tIn;
        std::cout << "\nEnter Source city (name or ID, or 'exit'): ";
        if (!(std::cin >> sIn) || toLower(sIn) == "exit") break;
        std::cout << "Enter Destination city (name or ID): ";
        if (!(std::cin >> tIn)) break;

        int src = resolveCity(sIn, cities);
        int dst = resolveCity(tIn, cities);
        if (src == -1 || dst == -1) {
            std::cout << "Invalid city name/ID. Try again.\n";
            continue;
        }

        PathResult rBfs = bfsPath(net, src, dst);
        PathResult rDfs = dfsPath(net, src, dst);
        PathResult rDijk = dijkstraPath(net, src, dst);
        PathResult rAstar = astarPath(net, src, dst);

        std::cout << std::fixed << std::setprecision(1);
        std::cout << "\n--- Shortest Path (" << cities[src] << " -> " << cities[dst] << ") ---\n";
        std::cout << "  BFS      : cost=" << rBfs.totalCost << " km | explored=" << rBfs.nodesExplored << " | "; printNamedPath(rBfs.path, cities); std::cout << "\n";
        std::cout << "  DFS      : cost=" << rDfs.totalCost << " km | explored=" << rDfs.nodesExplored << " | "; printNamedPath(rDfs.path, cities); std::cout << "\n";
        std::cout << "  Dijkstra : cost=" << rDijk.totalCost << " km | explored=" << rDijk.nodesExplored << " | "; printNamedPath(rDijk.path, cities); std::cout << "\n";
        std::cout << "  A*       : cost=" << rAstar.totalCost << " km | explored=" << rAstar.nodesExplored << " | "; printNamedPath(rAstar.path, cities); std::cout << "\n";

        char choice;
        std::cout << "\nSimulate live traffic delay / road closure? (y/n): ";
        std::cin >> choice;
        if (choice == 'y' || choice == 'Y') {
            std::string uIn, vIn;
            double mult = 1.0;
            std::cout << "Blocked/congested road FROM city: "; std::cin >> uIn;
            std::cout << "Blocked/congested road TO city: "; std::cin >> vIn;
            std::cout << "Traffic multiplier (e.g., 3.0 rush hour, 10.0 closure): "; std::cin >> mult;

            int u = resolveCity(uIn, cities), v = resolveCity(vIn, cities);
            if (u != -1 && v != -1) {
                TrafficScenario sc{"Live_Incident", "User update", {{u, v, mult}, {v, u, mult}}};
                applyTrafficScenario(net, sc);
                PathResult dpRes = dpDynamicRecalculate(net, src, dst);
                std::cout << "\n[Bellman-Ford DP Recalculated Route]\n  New Cost: " << dpRes.totalCost << " km | Route: ";
                printNamedPath(dpRes.path, cities);
                std::cout << "\n";
                net.resetTrafficWeights();
            }
        }
    }
    return 0;
}
