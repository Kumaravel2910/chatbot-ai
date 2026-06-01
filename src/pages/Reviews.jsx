import { useEffect, useState } from "react";
import axios from "axios";

function Reviews() {
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    try {
      const res = await axios.get(
        "https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings"
      );

      const filtered = res.data.filter(
        (item) => item.review && item.review !== ""
      );

      setReviews(filtered.reverse());
    } catch (err) {
      console.error(err);
    }
  };

  // 🔥 Negative keywords
  const negativeWords = [
    "bad","worst","poor","not","delay","late","disappoint",
    "terrible","awful","horrible","negative","unhappy",
    "frustrate","angry","sad","upset","regret",
    "complain","issue","problem","dissatisfied",
    "refund","cancel"
  ];

  // 🔴 Check negative
  const isNegative = (text) =>
    negativeWords.some((word) => text.includes(word));

  // 🔴 Negative reviews
  const negativeReviews = reviews.filter((r) =>
    isNegative((r.review || "").toLowerCase())
  );

  // 🟢 Positive reviews (everything else)
  const positiveReviews = reviews.filter((r) =>
    !isNegative((r.review || "").toLowerCase())
  );

  // 🎨 Styles
  const styles = {
    container: {
      padding: "30px",
      background: "#f9fafb",
      color: "#111827",
      minHeight: "100vh",
    },

    wrapper: {
      display: "flex",
      gap: "30px",
      marginTop: "30px",
    },

    box: {
      flex: 1,
      background: "#ffffff",
      padding: "20px",
      borderRadius: "16px",
      border: "1px solid #e5e7eb",
      boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
      display: "flex",
      flexDirection: "column",
      gap: "15px",
      maxHeight: "500px",
      overflowY: "auto",
    },

    card: {
      background: "#e5e7eb",
      padding: "15px",
      borderRadius: "12px",
      border: "1px solid #d1d5db",
    },

    email: {
      color: "#16a34a",
      marginBottom: "5px",
    },

    negativeEmail: {
      color: "#dc2626",
      marginBottom: "5px",
    },
  };

  return (
    <div style={styles.container}>
      <h1>Customer Reviews</h1>

      <div style={styles.wrapper}>
        {/* 👍 POSITIVE */}
        <div style={styles.box}>
          <h2>👍 Positive Reviews</h2>

          {positiveReviews.length > 0 ? (
            positiveReviews.map((r) => (
              <div key={r.bookingId} style={styles.card}>
                <h3 style={styles.email}>{r.email}</h3>
                <p>{r.review}</p>
              </div>
            ))
          ) : (
            <p>No positive reviews</p>
          )}
        </div>

        {/* 👎 NEGATIVE */}
        <div style={styles.box}>
          <h2>👎 Negative Reviews</h2>

          {negativeReviews.length > 0 ? (
            negativeReviews.map((r) => (
              <div key={r.bookingId} style={styles.card}>
                <h3 style={styles.negativeEmail}>{r.email}</h3>
                <p>{r.review}</p>
              </div>
            ))
          ) : (
            <p>No negative reviews</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default Reviews;