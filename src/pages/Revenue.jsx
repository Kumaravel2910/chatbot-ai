import { useEffect, useState } from "react";
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function Revenue() {
  const [chartData, setChartData] = useState(null);

  useEffect(() => {
    fetch("https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings")
      .then(res => res.json())
      .then(data => {

        const revenueMap = {};

        data.forEach(b => {
          const email = b.email?.S || b.email;
          const total = Number(b.total?.N || b.total || 0);

          if (!email) return;

          if (!revenueMap[email]) {
            revenueMap[email] = 0;
          }

          revenueMap[email] += total;
        });

        const labels = Object.keys(revenueMap);
        const values = Object.values(revenueMap);

        setChartData({
          labels,
          datasets: [
            {
              label: "Revenue per User",
              data: values,

              // ✅ BAR COLOR
              backgroundColor: "rgba(34, 197, 94, 0.7)",
              borderColor: "rgba(34, 197, 94, 1)",
              borderWidth: 1
            }
          ]
        });
      });
  }, []);

  // ✅ CHART OPTIONS (axis + text color)
  const options = {
    plugins: {
      legend: {
        labels: {
          color: "#ffffff"
        }
      }
    },
    scales: {
      x: {
        ticks: {
          color: "#ffffff"
        },
        grid: {
          color: "#374151"
        }
      },
      y: {
        ticks: {
          color: "#ffffff"
        },
        grid: {
          color: "#374151"
        }
      }
    }
  };

  return (
    <div>
      <h1 style={{ fontSize: "28px", marginBottom: "40px" }}>
        Revenue Chart
      </h1>

      <div
        style={{
          background: "#111827", // ✅ CENTER COLOR (dark)
          padding: "30px",
          borderRadius: "12px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
          maxWidth: "800px",
          margin: "0 auto",
          height: "400px",
          display: "flex",
          justifyContent: "center",
          alignItems: "center"
        }}
      >
        {chartData ? (
          <Bar data={chartData} options={options} />
        ) : (
          "Loading..."
        )}
      </div>
    </div>
  );
}