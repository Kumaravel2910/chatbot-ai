import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  UpdateCommand
} from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({ region: "ap-south-1" });
const db = DynamoDBDocumentClient.from(client);

export const handler = async (event) => {
  try {
    const body = JSON.parse(event.body);

    console.log("🔥 Webhook body:", body);

    // ✅ Razorpay webhook data
    const payment = body?.payload?.payment?.entity;

    const paymentId = payment?.id;
    const amount = payment?.amount / 100;
    const bookingId = payment?.notes?.bookingId;

    console.log("📦 bookingId:", bookingId);

    if (!paymentId || !bookingId) {
      return {
        statusCode: 400,
        body: "Missing data"
      };
    }

    // ✅ Save payment
    await db.send(new PutCommand({
      TableName: "ootygo_payments",
      Item: {
        paymentId,
        bookingId,
        amount,
        status: "PAID",
        createdAt: new Date().toISOString()
      }
    }));

    // ✅ Update booking
    await db.send(new UpdateCommand({
      TableName: "ootygo_bookings",
      Key: { bookingId },
      UpdateExpression: "SET paymentStatus = :p, #s = :s",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: {
        ":p": "PAID",
        ":s": "Confirmed"
      }
    }));

    console.log("✅ Booking updated");

    return {
      statusCode: 200,
      body: "OK"
    };

  } catch (err) {
    console.error("❌ Webhook error:", err);

    return {
      statusCode: 500,
      body: "Error"
    };
  }
};