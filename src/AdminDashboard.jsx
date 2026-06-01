import { NavLink, Outlet } from "react-router-dom";

export default function AdminDashboard() {

  const styles = {
    container: {
      display: "flex",
      background: "#a3a9ae", // light background
      minHeight: "100vh",
      color: "#111827",
      width: "100%"
    },

    sidebar: {
      width: "240px",
      background: "#adb1b9", // white sidebar
      padding: "20px",
      borderRight: "1px solid #e5e7eb"
    },

    title: {
      marginBottom: "30px",
      fontWeight: "bold"
    },

    menu: {
      display: "flex",
      flexDirection: "column",
      gap: "10px",
      width: "100%"
    },

    link: {
      textDecoration: "none",
      padding: "10px 12px",
      borderRadius: "8px",
      color: "#374151",
      transition: "0.2s"
    },

    activeLink: {
      background: "#dddfe3",
      color: "#111827",
      fontWeight: "600"
    },

    content: {
  flex: 1,
  padding: "30px",
  background: "#f9fafb",
  overflowX: "auto",   // ✅ FIX
  width: "0"           // ✅ VERY IMPORTANT
}
  };

  const menuItems = [
    { name: "Dashboard", path: "/admin" },
    { name: "Bookings", path: "/admin/bookings" },
    { name: "Revenue", path: "/admin/revenue" },
    { name: "Users", path: "/admin/users" },
    { name: "Payment Status", path: "/admin/payment-status" },
    { name: "Reviews", path: "/admin/reviews" }
  ];

    const userBox = {  fontSize: "14px" ,position: "absolute", bottom: "20px", left: "40px"};

  return (
    <div style={styles.container}>

      {/* SIDEBAR */}
      <div style={styles.sidebar}>
        <h2 style={styles.title}>Admin</h2>

        <div style={styles.menu}>
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              style={({ isActive }) =>
                isActive
                  ? { ...styles.link, ...styles.activeLink }
                  : styles.link
              }
            >
              {item.name}
            </NavLink>
          ))}
          <div style={userBox}>
          <p>admin@ootygo.com</p>
          <span style={{ color: "#22c55e" }}>● Online</span>
      </div>
        </div>
      </div>

      {/* PAGE CONTENT */}
      <div style={styles.content}>
        <Outlet />
      </div>

    </div>
  );
}