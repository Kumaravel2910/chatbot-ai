import { useEffect, useState } from "react";

export default function PaymentStatus() {
  const [bookings, setBookings] = useState([]);

  useEffect(() => {
    fetch("https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings")
      .then((res) => res.json())
      .then((data) => {
        console.log("RAW DATA:", data);

        const parsed =
          typeof data.body === "string" ? JSON.parse(data.body) : data;

        setBookings(parsed);
      })
      .catch((err) => console.error("Error:", err));
  }, []);

  const getStep = (status) => {
    if (status === "Lead") return 1;
    if (status === "Confirmed") return 2;
    if (status === "Completed") return 3;

    return 1;
  };

  const updateStatus = async (bookingId, status, mobile) => {
    await fetch(
      "https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/bookings",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ bookingId, status }),
      },
    );

    if (status === "Completed") {
      const reviewLink = `https://ootymessagebot.netlify.app/review?bookingId=${bookingId}`;
      console.log("FINAL LINK:", reviewLink);
      const message = `Hello 👋\n\nThanks for choosing OotyGo ❤️\n\nPlease give your review:\n\n\n${reviewLink}`;

      const whatsappURL = `https://wa.me/91${mobile}?text=${encodeURIComponent(message)}`;

      window.open(whatsappURL, "_blank");
    }

    window.location.reload();
  };

  return (
    <div>
      <h1>Payment Status</h1>

      {Array.isArray(bookings) &&
        bookings.map((b) => {
          const isPaid = b.paymentStatus === "PAID";

          // 🔥 CONTROL FLOW
          let step = 1;

          if (isPaid) {
            if (b.status === "Confirmed") step = 2;
            if (b.status === "Completed") step = 3;
          }
          return (
            <div
              key={b.bookingId}
              style={{
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
                color: "#111827",
                padding: "20px",
                marginBottom: "20px",
                borderRadius: "10px",
              }}
            >
              <h3>{b.bookingId}</h3>
              <p>{b.email}</p>

              {/* ✅ ADD THIS BLOCK HERE */}
              {!isPaid && (
                <div
                  style={{
                    background: "red",
                    color: "white",
                    padding: "5px 10px",
                    borderRadius: "8px",
                    display: "inline-block",
                    marginTop: "5px",
                  }}
                >
                  ❌ NOT PAID
                </div>
              )}

              {isPaid && (
                <div
                  style={{
                    background: "green",
                    color: "white",
                    padding: "5px 10px",
                    borderRadius: "8px",
                    display: "inline-block",
                    marginTop: "5px",
                  }}
                >
                  💰 PAID
                </div>
              )}

              {/* STATUS TRACKER */}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginTop: "20px",
                }}
              >
                <div style={{ marginTop: "15px" }}>
                  {b.status === "Lead" && isPaid && (
                    <button
                      onClick={() =>
                        updateStatus(b.bookingId, "Confirmed", b.mobile)
                      }
                      style={{
                        background: "#22c55e",
                        border: "none",
                        padding: "8px 14px",
                        borderRadius: "6px",
                        cursor: "pointer",
                      }}
                    >
                      Confirm Booking
                    </button>
                  )}

                  {b.status === "Confirmed" && isPaid && (
                    <button
                      onClick={() =>
                        updateStatus(b.bookingId, "Completed", b.mobile)
                      }
                      style={{
                        background: "#00e5ff",
                        border: "none",
                        padding: "8px 14px",
                        borderRadius: "6px",
                        cursor: "pointer",
                      }}
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
                {/* Lead */}

                <div style={{ flex: 1, textAlign: "center" }}>
                  <div
                    style={{
                      width: "30px",
                      height: "30px",
                      borderRadius: "50%",
                      background: step >= 1 ? "#22c55e" : "#444",
                      margin: "auto",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "white",
                      fontWeight: "bold",
                    }}
                  >
                    {step >= 1 ? "✓" : ""}
                  </div>

                  <p>Lead</p>
                </div>

                <div
                  style={{
                    height: "4px",
                    flex: 1,
                    background: step >= 2 ? "#22c55e" : "#444",
                  }}
                ></div>

                {/* Confirmed */}

                <div style={{ flex: 1, textAlign: "center" }}>
                  <div
                    style={{
                      width: "30px",
                      height: "30px",
                      borderRadius: "50%",
                      background: step >= 2 ? "#22c55e" : "#444",
                      margin: "auto",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "white",
                      fontWeight: "bold",
                    }}
                  >
                    {step >= 3 && "✓"}
                  </div>

                  <p>Confirmed</p>
                </div>

                <div
                  style={{
                    height: "4px",
                    flex: 1,
                    background: isPaid
                      ? "#22c55e"
                      : step >= 3
                        ? "#22c55e"
                        : "#444",
                  }}
                ></div>

                {/* Completed */}

                <div style={{ flex: 1, textAlign: "center" }}>
                  <div
                    style={{
                      width: "30px",
                      height: "30px",
                      borderRadius: "50%",
                      background: step >= 3 ? "#22c55e" : "#444",
                      margin: "auto",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "white",
                      fontWeight: "bold",
                    }}
                  >
                    {step >= 2 && "✓"}
                  </div>

                  <p>{isPaid ? "Payment Successful 💰" : "Completed"}</p>
                </div>
              </div>
            </div>
          );
        })}
    </div>
  );
}
