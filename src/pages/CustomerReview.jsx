import { useState } from "react";
import { useSearchParams } from "react-router-dom";

export default function CustomerReview() {
  const [searchParams] = useSearchParams();
  const bookingId = searchParams.get("bookingId");

  const [review, setReview] = useState("");

  const submitReview = async () => {
    await fetch("https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        bookingId,
        review
      })
    });

    alert("Review submitted successfully!");
  };

  return (
    <div style={{ padding: "30px", textAlign: "center" }}>
      <h2>Customer Review</h2>
      <p>Booking ID: {bookingId}</p>

      <textarea
        placeholder="Write your review..."
        value={review}
        onChange={(e) => setReview(e.target.value)}
        style={{ width: "300px", height: "100px" }}
      />

      <br /><br />

      <button onClick={submitReview}>
        Submit Review
      </button>
    </div>
  );
}