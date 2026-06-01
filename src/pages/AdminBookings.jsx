import { useEffect, useState } from "react";

function AdminBookings() {
  const [bookings, setBookings] = useState([]);

  useEffect(() => {
    fetch("https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings")
      .then((res) => res.json())
      .then((data) => {
        console.log("RAW DATA:", data);

        const parsed =
          typeof data.body === "string"
            ? JSON.parse(data.body)
            : data;

        setBookings(Array.isArray(parsed) ? parsed : []);
      })
      .catch((err) => console.error("Error:", err));
  }, []);

  const deleteBooking = async (bookingId) => {
    await fetch(
      "https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings",
      {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      }
    );

    setBookings((prev) =>
      prev.filter((b) => b.bookingId !== bookingId)
    );
  };

  return (
    <div style={{ padding: "20px", color: "black" }}>
      <h1>Admin Bookings</h1>

      <table style={{ borderSpacing: "20px" }}>
        <thead>
          <tr>
            <th>ID</th>
            <th>People</th>
            <th>Duration</th>
            <th>Email</th>
            <th>Mobile</th>
            <th>Total</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {Array.isArray(bookings) &&
            bookings.map((b) => (
              <tr key={b.bookingId}>
                <td>{b.bookingId}</td>
                <td>{b.people}</td>
                <td>{b.duration}</td>
                <td>{b.email}</td>
                <td>{b.mobile}</td>
                <td>₹{b.total}</td>
                <td>
                  <button onClick={() => deleteBooking(b.bookingId)} style={{background:"red"}}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

export default AdminBookings;