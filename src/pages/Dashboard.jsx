import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { FaBell, FaCog } from "react-icons/fa";

export default function Dashboard() {
  const [bookings, setBookings] = useState([]);

  useEffect(() => {
    fetch("https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings")
      .then((res) => res.json())
      .then((data) => setBookings(data));
  }, []);

  // ✅ TOTAL REVENUE
  const totalRevenue = bookings.reduce(
    (sum, b) => sum + Number(b.total?.N || b.total || 0),
    0,
  );
  // ✅ NEW: review count
const reviewCount = bookings.filter(
  (b) => b.review && b.review.trim() !== ""
).length;

  // ✅ CHART DATA
  const chartData = bookings.map((b, i) => ({
    name: "B" + i,
    total: Number(b.total?.N || b.total || 0),
  }));

  // ✅ FIRST define counts
  const confirmedCount = bookings.filter(
    (b) => b.status === "Confirmed",
  ).length;

  const pendingCount = bookings.filter((b) => b.status === "Lead").length;

  const completedCount = bookings.filter(
    (b) => b.status === "Completed",
  ).length;

  const activities = bookings
  .slice(-5) // last 5 bookings
  .reverse()
  .map((b) => {
    let text = "";

    if (b.status === "Lead") {
      text = "created a booking";
    } else if (b.status === "Confirmed") {
      text = "confirmed a booking";
    } else if (b.status === "Completed") {
      text = "completed a booking";
    }

    return {
      name: b.email || "User",
      action: text,
      time: new Date(b.createdAt).toLocaleString()
    };
  });

  // ✅ THEN use in pieData
  const pieData = [
    { name: "Confirmed", value: confirmedCount, color: "#22c55e" },
    { name: "Pending", value: pendingCount, color: "#facc15" },
    { name: "Completed", value: completedCount, color: "#3b82f6" },
  ];
  

  return (
    <div style={container}>
      {/* SIDEBAR */}
      

        

      {/* MAIN */}
      <div style={main}>
        {/* HEADER */}
        <div style={header}>
          <div>
            <h1>Welcome Back, Admin 👋</h1>
            <p style={{ opacity: 0.6 }}>
              Here is the latest overview of your travel bookings.
            </p>
          </div>

          <div style={icons}>
            <FaBell />
            <FaCog />
            <img
              src="https://i.pravatar.cc/40"
              alt="avatar"
              style={{ borderRadius: "50%" }}
            />
          </div>
        </div>

        {/* TOP CARDS */}
        <div style={cardRow}>
          <Card title="Total Bookings" value={bookings.length} />
          <Card title="Total Revenue" value={`₹${totalRevenue}`} />
          <Card title="Active Users" value={bookings.length} />
          <Card title="Reviews" value={reviewCount} />
        </div>

        {/* CHART + PIE */}
        <div style={grid}>
          {/* REVENUE */}
          <div style={box}>
            <h3>Revenue Overview</h3>

            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={chartData}>
                <XAxis dataKey="name" stroke="#aaa" />
                <YAxis stroke="#aaa" />
                <Tooltip />
                <Bar dataKey="total" fill="#22c55e" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* PIE + STATUS */}
          <div style={box}>
            <h3>Bookings Overview</h3>

            <div style={{ display: "flex", alignItems: "center" }}>
              <PieChart width={200} height={200}>
                <Pie
                  data={pieData}
                  dataKey="value"
                  cx="50%"
                  cy="50%"
                  outerRadius={70}
                >
                  {pieData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>

              {/* STATUS BOX */}
              <div style={statusBox}>
              <p>
                  <span style={{ color: "#facc15" }}>●</span> {pendingCount}{" "}
                  Pending
                </p>
                <p>
                  <span style={{ color: "#22c55e" }}>●</span> {confirmedCount}{" "}
                  Confirmed
                </p>

                <p>
                  <span style={{ color: "#3b82f6" }}>●</span> {completedCount}{" "}
                  Completed
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* QUICK STATS */}
        <div style={box}>
          <h3>Quick Stats</h3>

          <div style={quickRow}>
            <QuickCard value={bookings.length} label="Total Bookings" />
            <QuickCard value={`₹${totalRevenue}`}label="Revenue" />
            <QuickCard value={bookings.length}  label="Active Users" />
            <QuickCard value={reviewCount} label="Reviews" />
          </div>

          {/* STATUS ROW */}
          <div style={statusBox}>
            <p>
              <span style={{ color: "#22c55e" }}>●</span> {confirmedCount}{" "}
              Confirmed
            </p>
            <p>
              <span style={{ color: "#facc15" }}>●</span> {pendingCount} Pending
            </p>
            <p>
              <span style={{ color: "#3b82f6" }}>●</span> {completedCount}{" "}
              Completed
            </p>
          </div>
        </div>

        <div style={box}>
  <div style={activityHeader}>
    <h3>Recent Activities</h3>
  </div>

  {activities.map((a, i) => (
    <div key={i} style={activityItem}>
      <img src={`https://i.pravatar.cc/40?u=${i}`} style={avatar} />

      <div>
        <p>
          <b>{a.name}</b> {a.action}
        </p>
        <span style={time}>{a.time}</span>
      </div>
    </div>
  ))}
</div>
      </div>
    </div>
  );
}

// COMPONENTS

const activityHeader = {
  display: "flex",
  justifyContent: "space-between",
  marginBottom: "15px",
};

const activityItem = {
  display: "flex",
  gap: "12px",
  alignItems: "center",
  padding: "10px",
  borderRadius: "10px",
  background: "#111827",
  marginBottom: "10px",
};

const avatar = {
  width: "40px",
  height: "40px",
  borderRadius: "50%",
};

const time = {
  fontSize: "12px",
  opacity: 0.6,
};

const Card = ({ title, value }) => (
  <div style={card}>
    <p>{title}</p>
    <h2>{value}</h2>
  </div>
);

const QuickCard = ({ value, label }) => (
  <div style={quickCard}>
    <h2>{value}</h2>
    <p>{label}</p>
  </div>
);

//
// 🎨 STYLES
//

const container = {
  display: "flex",
  background: "#0f172a",
  color: "white",
  minHeight: "100vh",
};

const sidebar = {
  width: "240px",
  background: "#111827",
  padding: "20px",
  display: "flex",
  flexDirection: "column",
  gap: "15px",
};

const menu = { opacity: 0.7 };
const menuActive = {
  background: "#22c55e",
  padding: "10px",
  borderRadius: "6px",
};

const userBox = { marginTop: "auto", fontSize: "14px" };

const main = { flex: 1, padding: "30px" };

const header = {
  display: "flex",
  justifyContent: "space-between",
  marginBottom: "20px",
};

const icons = {
  display: "flex",
  gap: "15px",
  alignItems: "center",
};

const cardRow = {
  display: "flex",
  gap: "20px",
  marginBottom: "20px",
};

const card = {
  background: "#1f2937",
  padding: "20px",
  borderRadius: "12px",
  flex: 1,
};

const grid = {
  display: "flex",
  gap: "20px",
  marginBottom: "20px",
};

const box = {
  background: "#1f2937",
  padding: "20px",
  borderRadius: "12px",
  flex: 1,
};

const statusBox = {
  marginLeft: "20px",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
};

const quickRow = {
  display: "flex",
  gap: "20px",
  marginTop: "15px",
};

const quickCard = {
  background: "#111827",
  padding: "15px",
  borderRadius: "10px",
  flex: 1,
  textAlign: "center",
};

const statusRow = {
  display: "flex",
  justifyContent: "space-around",
  marginTop: "15px",
};
