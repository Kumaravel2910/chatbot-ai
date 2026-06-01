import React from "react";


function DatePickerComponent({ data, onOptionClick }) {
  const [start, setStart] = React.useState("");
  const [end, setEnd] = React.useState("");

  const confirm = () => {
    if (start && end) {
      onOptionClick(`${start} to ${end}`);
    }
  };

  return (
    <div className="message bot">
      <div className="bubble">
        <p>{data?.text || "📅 Select travel dates"}</p>

        <div style={{ marginTop: "10px" }}>
          <label>Start date:</label>
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </div>

        <div style={{ marginTop: "10px" }}>
          <label>End date:</label>
          <input
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </div>

        <button
          className="confirm-btn"
          onClick={confirm}
          style={{
            marginTop: "10px",
            padding: "8px 14px",
            background: "#007bff",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
          }}
        >
          Confirm Dates
        </button>
      </div>
    </div>
  );
}

function MemberSelector({ data, onOptionClick }) {
  const [count, setCount] = React.useState(data?.value || 1);

  const increment = () => {
    if (count < (data?.max || 50)) {
      setCount((prev) => prev + 1);
    }
  };

  const decrement = () => {
    if (count > (data?.min || 1)) {
      setCount((prev) => prev - 1);
    }
  };

  const confirm = () => {
    onOptionClick && onOptionClick(String(count));
  };

  return (
    <div className="message bot">
      <div className="bubble">
        <p>{data?.text || "Select number of members"}</p>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginTop: "10px",
          }}
        >
          <button
            onClick={decrement}
            style={{
              width: "40px",
              height: "40px",
              fontSize: "20px",
              cursor: "pointer",
            }}
          >
            −
          </button>

          <span
            style={{
              fontSize: "20px",
              fontWeight: "bold",
              minWidth: "30px",
              textAlign: "center",
            }}
          >
            {count}
          </span>

          <button
            onClick={increment}
            style={{
              width: "40px",
              height: "40px",
              fontSize: "20px",
              cursor: "pointer",
            }}
          >
            +
          </button>
        </div>

        <button
          onClick={confirm}
          style={{
            marginTop: "12px",
            padding: "8px 16px",
            background: "#007bff",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer",
            fontWeight: "bold",
          }}
        >
          Confirm
        </button>
      </div>
    </div>
  );
}

function BBQSelector({ data, onOptionClick }) {
  const [count, setCount] = React.useState(data?.value || 3);

  const increment = () => {
    if (count < (data?.max || 20)) {
      setCount((prev) => prev + 1);
    }
  };

  const decrement = () => {
    if (count > (data?.min || 3)) {
      setCount((prev) => prev - 1);
    }
  };

  return (
    <div className="message bot">
      <div className="bubble">
        <p>{data?.text || "🍖 BBQ Add-on"}</p>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginTop: "10px",
          }}
        >
          <button onClick={decrement}>−</button>

          <span
            style={{
              fontSize: "20px",
              fontWeight: "bold",
              minWidth: "30px",
              textAlign: "center",
            }}
          >
            {count}
          </span>

          <button onClick={increment}>+</button>
        </div>

        <div
          style={{
            marginTop: "12px",
            display: "flex",
            gap: "10px",
          }}
        >
          <button
            className="confirm-btn"
            onClick={() => onOptionClick(`bbq_yes_${count}`)}
            style={{
              background: "#28a745",
              color: "#fff",
              border: "none",
              padding: "8px 14px",
              borderRadius: "6px",
            }}
          >
            Yes
          </button>

          <button
            className="confirm-btn"
            onClick={() => onOptionClick("bbq_no")}
            style={{
              background: "#999",
              color: "#fff",
              border: "none",
              padding: "8px 14px",
              borderRadius: "6px",
            }}
          >
            No
          </button>
        </div>
      </div>
    </div>
  );
}
// ===============================
// 💬 MAIN MESSAGE COMPONENT
// ===============================
export default function Message(props) {

  const {
    sender,
    text,
    type,
    reply,
    link,
    data = {},
    title,
    items = [],
    options = [],
    buttonText,
    onOptionClick,
    bookingId
  } = props;

 const finalBookingId = bookingId || data?.bookingId;


  // USER MESSAGE
  if (sender === "user") {
    return (
      <div className="message user">
        <div className="bubble">{text}</div>
      </div>
    );
  }

  // TEXT MESSAGE
  if (!type || type === "text") {
    return (
      <div className="message bot">
        <div className="bubble">{reply || text}</div>
      </div>
    );
  }

  // WHATSAPP BUTTON
  if (type === "whatsapp") {
    return (
      <div className="bot-message">
        <p>{reply}</p>
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="whatsapp-btn"
        >
          📲 Confirm on WhatsApp
        </a>
      </div>
    );
  }

  // OPTIONS BUTTONS
  if (type === "options" && options?.length > 0) {
    return (
      <div className="message bot">
        <div className="bubble">
          {text && <p>{text}</p>}

          <div className="option-buttons">
            {options.map((opt) => (
              <button
                key={opt}
                className="option-btn"
                onClick={() => onOptionClick(opt)}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // SIGHTSEEING LIST
  if (type === "options" && items?.length > 0) {
    return (
      <div className="message bot">
        <div className="bubble">
          <h4>{title}</h4>
          <ul>
            {items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  if (type === "member_selector") {
    return <MemberSelector data={data} onOptionClick={onOptionClick} />;
  }

  if (type === "date_picker") {
    return <DatePickerComponent data={data} onOptionClick={onOptionClick} />;
  }

  if (type === "bbq_selector") {
    return <BBQSelector data={data} onOptionClick={onOptionClick} />;
  }



   if (type === "payment") {


 const handlePayment = () => {
  if (!window.Razorpay) {
    alert("Razorpay not loaded");
    return;
  }

  const options = {
    key: "rzp_live_Sa7oqKvoUHSnrq",
    amount: (data?.advanceAmount || 1) * 100,
    currency: "INR",

   handler: function (response) {

  alert("Payment success ✅");

  const bookingId = localStorage.getItem("bookingId");

  const phone = "919655062118";
  const session = data?.bookingSession || {};

  const whatsappText = `Hello OotyGo 👋

          Package details :

          Package details for ${session.duration
                  ?.replace("d", " days ")
                  ?.replace("n", " night") || ""}

          Cost: Rs. ${data?.perHeadPrice || 0}/- per head

          Members: ${session.people || ""}

          Inclusion:

          ${session.pickup || ""} busstand pickup and drop

          Accommodation: ${session.roomType || ""} rooms

          ${session.duration?.split(" ")[0] || ""} days of site seeing

          Ooty, Coonoor, Pykara

          2 times Breakfast, dinner non veg

          1 Night campfire 🔥

          Check in: 12 pm
          Check out: 10 am

          Exclusion:

          Park entry tickets
          Lunch

          ------------

          Grand Total: ₹${data?.amount || 0}

          Advance payable for confirmation: ₹${data?.advanceAmount || 0}

          Balance due at check in: ₹${data?.balanceAmount || 0}

          T&C apply:
          https://www.ootygo.com/Terms

          Please confirm availability.`;

  const whatsappLink =
    `https://wa.me/${phone}?text=${encodeURIComponent(whatsappText)}`;

  // ✅ OPEN WHATSAPP FIRST
  window.location.href = whatsappLink;

  // ✅ THEN CALL API (non-blocking)
  fetch("https://nazwif6k01.execute-api.ap-south-1.amazonaws.com/default/webhookFun", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      paymentId: response.razorpay_payment_id,
      bookingId: bookingId,
      amount:  (data?.advanceAmount || 1) * 100,
    })
  })
  .catch(err => console.error("Fetch error:", err));

},

        //         const phone = "919655062118";
        //         const session = data?.bookingSession || {};

        //         const whatsappText = `Hello OotyGo 👋

        //   Package details :

        //   Package details for ${session.duration
        //           ?.replace("d", " days ")
        //           ?.replace("n", " night") || ""}

        //   Cost: Rs. ${data?.perHeadPrice || 0}/- per head

        //   Members: ${session.people || ""}

        //   Inclusion:

        //   ${session.pickup || ""} busstand pickup and drop

        //   Accommodation: ${session.roomType || ""} rooms

        //   ${session.duration?.split(" ")[0] || ""} days of site seeing

        //   Ooty, Coonoor, Pykara

        //   2 times Breakfast, dinner non veg

        //   1 Night campfire 🔥

        //   Check in: 12 pm
        //   Check out: 10 am

        //   Exclusion:

        //   Park entry tickets
        //   Lunch

        //   ------------

        //   Grand Total: ₹${data?.amount || 0}

        //   Advance payable for confirmation: ₹${data?.advanceAmount || 0}

        //   Balance due at check in: ₹${data?.balanceAmount || 0}

        //   T&C apply:
        //   https://www.ootygo.com/Terms

        //   Please confirm availability.`;

        //         const whatsappLink =
        //           `https://wa.me/${phone}?text=${encodeURIComponent(whatsappText)}`;

        //         window.location.href = whatsappLink;
        // },

        prefill: {
          name: data?.name,
          email: data?.email,
          contact: data?.mobile,
        },

        theme: {
          color: "#22c55e",
        },
      };

      console.log("Options for Razorpay:", options);

      const rzp = new window.Razorpay(options);
      rzp.open();
    };

    return (
      <div className="message bot">
        <div className="bubble">
          <p>{reply}</p>

          <button
            onClick={handlePayment}
            style={{
              marginTop: "10px",
              padding: "10px 16px",
              background: "#22c55e",
              color: "#fff",
              border: "none",
              borderRadius: "8px",
              cursor: "pointer",
              fontWeight: "bold",
            }}
          >
            💳 Pay Now
          </button>
        </div>
      </div>
    );
  }

  if (type === "confirm_button") {
    return (
      <div className="message bot">
        <div className="bubble">
          <pre style={{ whiteSpace: "pre-wrap" }}>{reply}</pre>

          {/* ✅ Terms & Conditions Link */}
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "block",
                marginTop: "10px",
                marginBottom: "10px",
                color: "#007bff",
                fontWeight: "bold",
                textDecoration: "underline",
              }}
            >
              📄 Terms & Conditions
            </a>
          )}

          <button
            className="confirm-btn"
            onClick={() => onOptionClick("confirm")}
            style={{
              marginTop: "10px",
              padding: "10px 14px",
              background: "#25D366",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "bold",
            }}
          >
            {buttonText || "Confirm Booking"}
          </button>
        </div>
      </div>
    );
  }

  return null;
}
