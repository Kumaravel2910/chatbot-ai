// import { useEffect, useState } from "react";

// export default function PaymentSuccess() {
//   const [status, setStatus] = useState("checking");

//   useEffect(() => {
//   const sendPayment = async () => {
//     const bookingId = localStorage.getItem("bookingId");

//     console.log("SENDING PAYMENT:", bookingId);

//     await fetch(
//       "https://nazwif6k01.execute-api.ap-south-1.amazonaws.com/default/webhookFun",
//       {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json"
//         },
//         body: JSON.stringify({
//           paymentId: "manual_" + Date.now(),
//           bookingId,
//           amount: 1
//         })
//       }
//     );

//     // ✅ AFTER SAVE → REDIRECT ADMIN
//     setTimeout(() => {
//       window.location.href = "/admin/payment-status";
//     }, 2000);
//   };

//   sendPayment();
// }, []);

//   return (
//     <div style={{ textAlign: "center", padding: "50px" }}>
//       {status === "checking" && <h2>⏳ Processing Payment...</h2>}
//       {status === "paid" && <h2>✅ Payment Successful</h2>}
//       {status === "error" && <h2>❌ Payment Failed</h2>}
//     </div>
//   );
// }