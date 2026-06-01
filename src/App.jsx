import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import ChatPage from "./pages/ChatPage";
import ReviewPage from "./pages/ReviewPage";
import AdminDashboard from "./AdminDashboard";
import AdminBookings from "./pages/AdminBookings";
import Revenue from "./pages/Revenue";
import Users from "./pages/Users";
import PaymentStatus from "./pages/PaymentStatus";
import Reviews from "./pages/Reviews";

import "./styles/chat.css";
import Dashboard from "./pages/Dashboard";
// import PaymentSuccess from "./pages/PaymentSuccess";

function App() {
  return (
    <Router>
      <Routes>

        {/* Chatbot */}
        <Route path="/" element={<ChatPage />} />
        <Route path="/review" element={<ReviewPage />} />

        {/* ✅ FIXED: Payment Success OUTSIDE */}
        {/* <Route path="/payment-success" element={<PaymentSuccess />} /> */}

        {/* Admin layout */}
        <Route path="/admin" element={<AdminDashboard />}>
          <Route index element={<Dashboard />} /> 
          <Route path="bookings" element={<AdminBookings />} />
          <Route path="revenue" element={<Revenue />} />
          <Route path="users" element={<Users />} />
          <Route path="payment-status" element={<PaymentStatus />} />
          <Route path="reviews" element={<Reviews />} />
        </Route>

      </Routes>
    </Router>
  );
}

export default App;
