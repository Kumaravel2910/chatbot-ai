import axios from "axios";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";

function ReviewPage() {
  const [searchParams] = useSearchParams();
  const bookingId = searchParams.get("bookingId");

  const [review, setReview] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const submitReview = async () => {
    if (!review) {
      alert("Enter review");
      return;
    }

    try {
      await axios.patch(
        "https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings",
        { bookingId, review }
      );

      setSubmitted(true);
    } catch (err) {
      console.error(err);
      alert("Failed to submit review");
    }
  };

  // 🎨 Styles
  const styles = {
    container: {
      height: "100vh",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      background: "#0b0f1a",
      color: "white",
    },
    box: {
      background: "#111827",
      padding: "30px",
      borderRadius: "12px",
      width: "350px",
      textAlign: "center",
      boxShadow: "0 0 20px rgba(0,0,0,0.5)",
    },
    textarea: {
      width: "100%",
      height: "100px",
      marginTop: "15px",
      padding: "10px",
      borderRadius: "8px",
      border: "none",
      outline: "none",
      resize: "none",
    },
    button: {
      marginTop: "15px",
      padding: "10px 20px",
      background: "#22c55e",
      border: "none",
      borderRadius: "8px",
      color: "white",
      cursor: "pointer",
    },
  };

  return (
    <div style={styles.container}>
      {!submitted ? (
        <div style={styles.box}>
          <h2>⭐ Give Your Review</h2>

          <textarea
            style={styles.textarea}
            value={review}
            onChange={(e) => setReview(e.target.value)}
            placeholder="Write your experience..."
          />

          <button style={styles.button} onClick={submitReview}>
            Submit Review
          </button>
        </div>
      ) : (
        <div style={styles.box}>
          <h2>✅ Thank You!</h2>
          <p>Your review has been submitted.</p>
        </div>
      )}
    </div>
  );
}

export default ReviewPage;