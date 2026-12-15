import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "data"))


def read_csv_safe(path):
    if os.path.exists(path):
        return pd.read_csv(path)
    print(f"Warning: File not found: {path}")
    return None


def main():
    dijkstra_data = read_csv_safe(os.path.join(DATA_DIR, "dijkstra_output.csv"))
    bfs_data = read_csv_safe(os.path.join(DATA_DIR, "bfs_output.csv"))
    dfs_data = read_csv_safe(os.path.join(DATA_DIR, "dfs_output.csv"))
    dyn_data = read_csv_safe(os.path.join(DATA_DIR, "dynamic_routing_nodes.csv"))

    # 1. Dijkstra vs BFS (Sample 5-node city)
    if dijkstra_data is not None and bfs_data is not None:
        dijk_num = dijkstra_data.copy()
        dijk_num["Distance"] = pd.to_numeric(dijk_num["Distance"], errors="coerce")
        plt.figure(figsize=(7, 4))
        plt.plot(dijk_num["Node"], dijk_num["Distance"], marker="o", label="Dijkstra (Weighted Cost)")
        plt.plot(bfs_data["Node"], bfs_data["Distance"], marker="s", label="BFS (Hop Count)")
        plt.title("Shortest Path Comparison: Dijkstra (Weighted) vs BFS (Unweighted)")
        plt.xlabel("Intersection Node ID")
        plt.ylabel("Distance / Cost from Source (Node 0)")
        plt.legend()
        plt.grid(alpha=0.5)
        plt.tight_layout()
        plt.savefig(os.path.join(DATA_DIR, "comparison_dijkstra_bfs.png"), dpi=150)
        plt.close()

    # 2. DFS Traversal Order
    if dfs_data is not None:
        plt.figure(figsize=(6, 3.5))
        plt.bar(range(len(dfs_data["Visit_Order"])), dfs_data["Visit_Order"], color="#e67e22")
        plt.title("DFS Traversal Order from Source Node 0")
        plt.xlabel("Traversal Step")
        plt.ylabel("Visited Intersection ID")
        plt.grid(axis="y", alpha=0.4)
        plt.tight_layout()
        plt.savefig(os.path.join(DATA_DIR, "dfs_order.png"), dpi=150)
        plt.close()

    # 3. Dynamic Routing Node Distances across Scenarios
    if dyn_data is not None:
        plt.figure(figsize=(8, 4.5))
        for node in sorted(dyn_data["Node"].unique()):
            sub = dyn_data[dyn_data["Node"] == node]
            plt.plot(sub["Round"], sub["Distance"], marker="o", label=f"Node {node}")
        plt.title("Dynamic Traffic Routing (DP): Shortest Distances Across Scenarios")
        plt.xlabel("Traffic Scenario Round")
        plt.ylabel("Optimal Travel Cost from Source (Node 0)")
        plt.xticks(sorted(dyn_data["Round"].unique()))
        plt.legend()
        plt.grid(alpha=0.5)
        plt.tight_layout()
        plt.savefig(os.path.join(DATA_DIR, "dynamic_routing_plot.png"), dpi=150)
        plt.close()

    print("Baseline plots saved in data/ folder.")


if __name__ == "__main__":
    main()
