import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  ScanCommand,
  UpdateCommand
} from "@aws-sdk/lib-dynamodb";


const client = new DynamoDBClient({
  region: "ap-south-1"
});

const db = DynamoDBDocumentClient.from(client);

export async function updateBookingStatus(bookingId, status) {
  await db.send(new UpdateCommand({
    TableName: "ootygo_bookings",
    Key: { bookingId },
    UpdateExpression: "set #s = :s",
    ExpressionAttributeNames: {
      "#s": "status"
    },
    ExpressionAttributeValues: {
      ":s": status
    }
  }));
}
// ===============================
// ✅ SAVE BOOKING (FIXED)
// ===============================
export async function saveBooking(session, total) {

  const bookingId = "BOOK-" + Date.now();

  const item = {
    bookingId,

    // ✅ store only needed fields
    people: session.people,
    duration: session.duration,
    pickup: session.pickup,

    email: session.email,
    mobile: session.mobile,

    roomType: session.roomType,
    vehicle: session.vehicle,

    total: total,

    // ✅ IMPORTANT FOR FLOW
    status: "Lead",
    paymentStatus: "Pending",

    review: "",

    createdAt: new Date().toISOString()
  };

  await db.send(new PutCommand({
    TableName: "ootygo_bookings",
    Item: item
  }));

  return bookingId;
}


// ===============================
// ✅ GET BOOKINGS
// ===============================
export async function getBookings() {
  const data = await db.send(new ScanCommand({
    TableName: "ootygo_bookings"
  }));

  return data.Items || [];
}



// ===============================
// ✅ UPDATE PAYMENT STATUS (WEBHOOK)
// ===============================
export async function updatePayment(bookingId) {

  await db.send(new UpdateCommand({
    TableName: "ootygo_bookings",
    Key: { bookingId },

    UpdateExpression: "SET paymentStatus = :p, #s = :s",
    ExpressionAttributeNames: {
      "#s": "status"
    },
    ExpressionAttributeValues: {
      ":p": "PAID",
      ":s": "Confirmed"
    }
  }));

  return true;
}