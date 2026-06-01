import { Link } from "react-router-dom";

export default function Sidebar() {

  return (
    <div className="sidebar">
      <h2>Admi</h2>

      <nav className="sidebar-menu">
        <Link to="/admin">Dashboard</Link>
        <Link to="/admin/bookings">Bookings</Link>
        <Link to="/admin/revenue">Revenue</Link>
        <Link to="/admin/users">Users</Link>
        <Link to="/admin/payment-status">Payment Status</Link>
        <Link to="/admin/reviews">Reviews</Link>
        <p>admin@ootygo.com</p>
        <span style={{ color: "#22c55e" }}>● Online</span>
      </nav>
    </div>
  );
}
