import {
  ArcElement, BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import { fmt } from "../utils/format";

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const PALETTE = ["#387ed1", "#ff7043", "#26a69a", "#ab47bc", "#ffa726", "#5c6bc0", "#ec407a", "#8d6e63", "#78909c", "#9ccc65"];

export function DoughnutChart({ labels, values }) {
  return (
    <Doughnut
      data={{
        labels,
        datasets: [{ data: values, backgroundColor: PALETTE, borderColor: "#fff", borderWidth: 2 }],
      }}
      options={{
        maintainAspectRatio: false,
        cutout: "62%",
        plugins: {
          legend: { position: "right", labels: { boxWidth: 10, font: { size: 12 } } },
          tooltip: { callbacks: { label: (c) => ` ${c.label}: ₹${fmt(c.parsed)}` } },
        },
      }}
    />
  );
}

export function PnlBarChart({ labels, values }) {
  return (
    <Bar
      data={{
        labels,
        datasets: [
          {
            label: "P&L (₹)",
            data: values,
            backgroundColor: values.map((v) => (v >= 0 ? "rgba(76,175,80,.75)" : "rgba(223,81,76,.75)")),
            borderRadius: 3,
          },
        ],
      }}
      options={{
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (c) => ` ₹${fmt(c.parsed.y)}` } },
        },
        scales: {
          x: { grid: { display: false } },
          y: { ticks: { callback: (v) => `₹${Number(v).toLocaleString("en-IN")}` } },
        },
      }}
    />
  );
}
