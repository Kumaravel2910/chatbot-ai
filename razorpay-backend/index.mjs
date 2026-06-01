


import Razorpay from "razorpay";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});


import { saveBooking, updateBookingStatus } from "./dynamo.js";

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, ScanCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({ region: "ap-south-1" });
const db = DynamoDBDocumentClient.from(client);

let flow = { step: "idle", selectedCab: null, selectedSightseeing: null };
let bookingSession = {
  package: null,
  duration: null,
  people: null,
  dates: null,
  dateDetails: null,

  email: null,
  mobile: null,

  pickup: "Ooty",
  vehicle: null,
  vehiclePrice: 0,
  roomType: null,
  rooms: null,
  packagePrice: null,
  roomPrice: null,
  cabPrice: null,
  sightseeingPrice: null,
  total: null,
  extraCampfire: false,
  extraCampfirePrice: 0,
  bbqKg: 0,
  bbqPrice: 0
};
function detectDayType(message) {
  message = message.toLowerCase();
  if (
    message.includes("school holiday") ||
    message.includes("long holiday") ||
    message.includes("busy")
  ) {
    return "busy";
  }
  if (message.includes("saturday") || message.includes("sunday")) {
    return "mid";
  }
  const dateMatch = message.match(
    /\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/,
  );
  if (dateMatch) {
    const date = new Date(dateMatch[0]);
    const day = date.getDay();
    if (day === 0 || day === 6) return "mid";
    return "normal";
  }
  return null;
}

function extractPeopleCount(message) {
  message = message.trim().toLowerCase();
  let match =
    message.match(/(\d+)\s*(people|persons|guests|members)/);
  if (match)
    return parseInt(match[1]);

  if (/^\d+$/.test(message))
    return parseInt(message);

  return null;
}

function extractDates(message) {
  message = message.toLowerCase().trim();
  const isoMatch = message.match(/(\d{4})-(\d{2})-(\d{2}).*(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const monthNames = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const startMonth = monthNames[parseInt(isoMatch[2]) - 1];
    const endMonth = monthNames[parseInt(isoMatch[5]) - 1];
    const startDay = parseInt(isoMatch[3]);
    const endDay = parseInt(isoMatch[6]);
    return [`${startMonth} ${startDay}`, `${endMonth} ${endDay}`];
  }

  const monthRegex = /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/;
  const monthMatch = message.match(monthRegex);
  if (!monthMatch) return null;
  const month = monthMatch[1];
  let cleaned = message
    .replace(monthRegex, "")
    .replace(/(to|-|,)/g, " ")
    .replace(/\s+/g, " ");

  const numbers = cleaned.match(/\d{1,2}/g);
  if (!numbers || numbers.length < 2) return null;

  return [`${month} ${numbers[0]}`, `${month} ${numbers[1]}`];
}

function getDaysFromDuration(duration) {
  if (!duration) return null;

  if (duration === "2d 1n") return 2;
  if (duration === "3d 2n") return 3;
  if (duration === "4d 3n") return 4;

  return null;
}

function getDateRangeDetails(startStr, endStr) {
  const months = {
    jan: 0,
    feb: 1,
    mar: 2,
    apr: 3,
    may: 4,
    jun: 5,
    jul: 6,
    aug: 7,
    sep: 8,
    oct: 9,
    nov: 10,
    dec: 11,
  };
  function parseDate(str) {
    if (!str) return null;

    const parts = str.toLowerCase().trim().split(/\s+/);
    if (parts.length !== 2) return null;

    const mon = parts[0];
    const day = parseInt(parts[1]);

    if (!(mon in months) || isNaN(day)) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0); // ✅ FIX

    let year = today.getFullYear();
    let date = new Date(year, months[mon], day);
    date.setHours(0, 0, 0, 0); // ✅ FIX

    // ❌ BLOCK PAST DATES
    if (date < today) {
      return null;
    }

    return date;
  }

  function generateWhatsAppLink(session) {
    const phone = "9655062118";
    const text = `
          Hello OotyGo 👋
          I would like to confirm my booking.
          
          Package: ${session.packageSelected || "N/A"}
          Room Type: ${session.roomType || "N/A"}
          People: ${session.people || "N/A"}
          Dates: ${session.dates || "N/A"}
          Total: ₹${session.total || "Pending"}
          
          Please confirm availability.
          `;

    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  }

  const start = parseDate(startStr);
  const end = parseDate(endStr);

  if (!start || !end) {
    return null;
  }



  const days = [];

  let current = new Date(start.getTime());

  while (current <= end) {
    const day = current.getDay();

    let type = "normal";

    if (day === 0 || day === 6) {
      type = "mid";
    }

    days.push({
      date: current.toDateString(),
      dayType: type,
    });

    current.setDate(current.getDate() + 1);
  }

  return days;
}

const send = (data, statusCode = 200) => ({
  statusCode,
  headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "OPTIONS,POST,GET,PUT,DELETE"
  },
  body: JSON.stringify(data),
});

function calculateRoomsForPeople(people, roomType) {
  if (!people || !roomType) return null;
  const capacity = roomType === "Standard" ? 4 : 3;
  return Math.ceil(people / capacity);
}
function extractCabSeat(message) {
  if (message.includes("4+1")) return "4+1";
  if (message.includes("7+1")) return "7+1";
  if (message.includes("13+1")) return "13+1";
  if (message.includes("22+1")) return "22+1";
  return null;
}
function extractLocation(message) {
  if (message.includes("ooty")) return "ooty";
  if (message.includes("coonoor")) return "coonoor";
  if (message.includes("pykara")) return "pykara";
  if (message.includes("mudumalai")) return "mudumalai";
  if (message.includes("kotagiri")) return "kotagiri";
  if (message.includes("avalanche")) return "avalanche";
  return null;
}

async function correctUserText(text, apiKey) {
  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "openai/gpt-4o-mini",
          temperature: 0,
          messages: [
            {
              role: "system",
              content: `
                You are a spell corrector.
                Fix only spelling mistakes.
                Do NOT change meaning.
                Do NOT add new words.
                Return ONLY the corrected sentence.
`,
            },
            {
              role: "user",
              content: text,
            },
          ],
          max_tokens: 40,
        }),
      },
    );
    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim() || text;
  } catch (err) {
    console.error("Spell correction failed:", err);
    return text;
  }
}

function extractDuration(message) {

  message = message.toLowerCase();

  if (
    message.includes("2 days 1 night") ||
    message.includes("2 day 1 night") ||
    message.includes("2d 1n")
  ) return "2d 1n";

  if (
    message.includes("3 days 2 nights") ||
    message.includes("3 days 2 night") ||
    message.includes("3d 2n")
  ) return "3d 2n";

  if (
    message.includes("4 days 3 nights") ||
    message.includes("4 days 3 night") ||
    message.includes("4d 3n")
  ) return "4d 3n";

  return null;
}

function extractMembers(message) {

  message = message.trim().toLowerCase();

  // Case 1: "10 members"
  let match =
    message.match(/(\d+)\s*(member|members|people|persons|guests)/);

  if (match)
    return parseInt(match[1]);


  // Case 2: plain number "10"
  if (/^\d+$/.test(message))
    return parseInt(message);


  return null;
}


function autoSelectPackageByPeople(count) {
  if (!count) return null;

  if (count >= 6) return "private group";
  if (count === 2) return "couples";
  if (count >= 3 && count <= 5) return "friends & family";

  return "customizable";
}

function autoSelectCabByPeople(count) {
  if (!count) return null;

  if (count <= 4) return "4+1";
  if (count <= 7) return "7+1";
  if (count <= 13) return "13+1";
  if (count <= 22) return "22+1";

  return null;
}



const PRIVATE_GROUP = {
  "2d 1n": { original: "₹2,999", offer: "₹2,499" },
  "3d 2n": { original: "₹4,499", offer: "₹3,999" },
  "4d 3n": { original: "₹5,999", offer: "₹5,499" }
};
const COUPLES = {
  "2d 1n": { original: "₹9,999", offer: "₹8,999" },
  "3d 2n": { original: "₹16,999", offer: "₹15,999" },
  "4d 3n": { original: "₹21,999", offer: "₹19,999" }
};
const FAMILY_AND_FRIENDS = {
  "2d 1n": { original: "₹2,799", offer: "₹2,399" },
  "3d 2n": { original: "₹3,999", offer: "₹3,499" },
  "4d 3n": { original: "₹5,499", offer: "₹4,999" }
};
const CUSTOMIZABLE = {
  "2d 1n": { original: "₹3,499", offer: "₹2,999" },
  "3d 2n": { original: "₹5,499", offer: "₹4,499" },
  "4d 3n": { original: "₹6,999", offer: "₹5,999" }
};

function calculateRoomTotal(dateDetails, roomType, rooms, pricing) {
  if (!dateDetails || !roomType || !rooms || !pricing) return null;

  let total = 0;
  let breakdown = [];

  dateDetails.forEach(d => {
    const price = pricing[roomType.toLowerCase()].prices[d.dayType];
    const dayTotal = price * rooms;
    total += dayTotal;

    breakdown.push({
      date: d.date,
      type: d.dayType,
      price,
      rooms,
      total: dayTotal
    });
  });

  return { total, breakdown };
}



function calculateDurationFromDates(dateDetails) {
  if (!Array.isArray(dateDetails) || dateDetails.length === 0) return null;

  const days = dateDetails.length;
  const nights = days > 0 ? days - 1 : 0;

  return `${days}d ${nights}n`;
}

const CAB_PRICE_MAP = {
  "4+1": 2499,
  "7+1": 4499,
  "13+1": 5499,
  "22+1": 6499
};

const ADDON_PRICES = {
  campfire: 1500,
  bbqPerKg: 800,
  bbqMinKg: 3
};

const VEHICLE_PACKAGE_PRICE = {

  "2d 1n": {
    ooty: {
      sedan: 4000,
      ciaz: 5000,
      ertiga: 7000,
      innova: 7000,
      crysta: 10000,
      tt14: 9500,
      tt18: 12000
    },
    coimbatore: {
      sedan: 10200,
      ciaz: 11900,
      ertiga: 12900,
      innova: 14000,
      crysta: 16200,
      tt14: 18500,
      tt18: 22200
    },
    mysuru: {
      sedan: 9700,
      ciaz: 11300,
      ertiga: 12250,
      innova: 13250,
      crysta: 15400,
      tt14: 17600,
      tt18: 21100
    },
    mettupalayam: {
      sedan: 8500,
      ciaz: 9500,
      ertiga: 10500,
      innova: 11500,
      crysta: 13500,
      tt14: 15500,
      tt18: 18500
    }
  },

  "3d 2n": {
    ooty: {
      sedan: 9700,
      ciaz: 11300,
      ertiga: 12250,
      innova: 13250,
      crysta: 15400,
      tt14: 17600,
      tt18: 21100
    },
    coimbatore: {
      sedan: 10200,
      ciaz: 11900,
      ertiga: 12900,
      innova: 14000,
      crysta: 16200,
      tt14: 18500,
      tt18: 22200
    }
  },

  "4d 3n": {
    ooty: {
      sedan: 12800,
      ciaz: 15000,
      ertiga: 16300,
      innova: 17600,
      crysta: 20500,
      tt14: 23500,
      tt18: 28200
    }
  }

};



function checkFAQMatch(message, websiteData) {
  if (!websiteData || !websiteData.faq) return null;

  const cleanedMessage = message
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .trim();

  const words = cleanedMessage.split(/\s+/);

  let bestMatch = null;
  let highestScore = 0;

  for (const item of websiteData.faq) {
    let score = 0;

    for (const keyword of item.keywords) {
      const cleanKeyword = keyword.toLowerCase();

      // Exact phrase match gets high score
      if (cleanedMessage.includes(cleanKeyword)) {
        score += 3;
      }

      // Word match gets small score
      const keywordWords = cleanKeyword.split(" ");
      for (const word of keywordWords) {
        if (words.includes(word) && word.length > 3) {
          score += 1;
        }
      }
    }

    if (score > highestScore) {
      highestScore = score;
      bestMatch = item.answer;
    }
  }

  // Only return if score strong enough
  if (highestScore >= 3) {
    return bestMatch;
  }

  return null;
}
function isBookingQuery(message) {
  return (
    message.includes("package") ||
    message.match(/\d+\s*(day|days|d)/) ||
    message.match(/\d+\s*(night|nights|n)/)
  );
}

function showFinalPackageSummary() {
  flow.step = "waitingAddonCampfire";
  // safety check
  if (!bookingSession.duration) {
    bookingSession.duration =
      calculateDurationFromDates(
        bookingSession.dateDetails
      );
  }

  // ask dates if missing
  if (!bookingSession.dateDetails) {

    flow.step = "waitingDates";

    return send({
      type: "date_picker",
      text: "📅 Please select travel dates"
    });

  }

  // ask room type if missing
  if (!bookingSession.roomType) {

    flow.step = "waitingRoomType";

    return send({
      type: "options",
      text: "🏨 Please select room type:",
      options: ["Standard", "Luxury"]
    });

  }

  // detect package type
  const packageType =
    autoSelectPackageByPeople(
      bookingSession.people
    );

  let priceTable;
  let packageName;

  if (packageType === "private group") {
    priceTable = PRIVATE_GROUP;
    packageName = "Private Group Package";
  }
  else if (packageType === "couples") {
    priceTable = COUPLES;
    packageName = "Couples Package";
  }
  else if (packageType === "friends & family") {
    priceTable = FAMILY_AND_FRIENDS;
    packageName = "Friends & Family Package";
  }
  else {
    priceTable = CUSTOMIZABLE;
    packageName = "Customizable Package";
  }

  const durationKey =
    bookingSession.duration.toLowerCase();

  const priceObj =
    priceTable[durationKey];

  if (!priceObj) {
    return send({
      type: "text",
      reply: "Package price not found."
    });
  }
  let perPersonPrice =
    Number(priceObj.offer.replace(/[₹,]/g, ""));

  // ✅ ADD FOOD + CAMPFIRE BASED ON DURATION
  let foodCost = 0;
  let campfireCost = 0;

  if (bookingSession.duration === "2d 1n") {
    foodCost = 1200;
    campfireCost = 800;
  }
  else if (bookingSession.duration === "3d 2n") {
    foodCost = 2400;
    campfireCost = 800;
  }
  else if (bookingSession.duration === "4d 3n") {
    foodCost = 3200;
    campfireCost = 800;
  }





  if (bookingSession.duration === "2d 1n") {

    flow.step = "waitingAddonBBQ";

    return send({
      type: "bbq_selector",
      data: {
        text: `🍖 BBQ Add-on

₹800 per kg
Minimum 3 kg required

Select BBQ quantity`,
        value: 3,
        min: 3,
        max: 20
      }
    });

  } else {

    flow.step = "waitingAddonCampfire";

    return send({
      type: "options",
      text: `🔥 Add Extra Campfire?

₹1500 per night`,
      options: ["Yes", "No"]
    });

  }
}

const PACKAGE_DETAILS = {
  "private group": {
    inclusions: [
      "Private cab",
      "Pickup & Drop",
      "Hill view stay",
      "Breakfast & Dinner",
      "Sightseeing",
      "Campfire"
    ],
    exclusions: [
      "Lunch",
      "Entry tickets",
      "Personal expenses"
    ],
    addons: [
      "BBQ / Grill",
      "Toy Train Ride",
      "Lunch"
    ]
  },

  "couples": {
    inclusions: [
      "Private cab",
      "Pickup & Drop",
      "Hill view stay",
      "Breakfast & Dinner",
      "Sightseeing",
      "Campfire"
    ],
    exclusions: [
      "Lunch",
      "Entry tickets",
      "Personal expenses"
    ],
    addons: [
      "Candle Light Dinner",
      "Couple Photoshoot",
      "Bed Decoration",
      "Toy Train Ride",
      "BBQ / Grill"
    ]
  },

  "friends & family": {
    inclusions: [
      "Private cab",
      "Pickup & Drop",
      "Hill view stay",
      "Breakfast & Dinner",
      "Sightseeing",
      "Campfire"
    ],
    exclusions: [
      "Lunch",
      "Entry tickets",
      "Personal expenses"
    ],
    addons: [
      "Toy Train Ride",
      "BBQ / Grill",
      "Lunch"
    ]
  },

  "customizable": {
    inclusions: [
      "Flexible itinerary",
      "Choice of cab type",
      "Custom stay options",
      "Meal plan selection",
      "Sightseeing as per preference"
    ],
    exclusions: [
      "Unselected addons",
      "Entry tickets",
      "Personal expenses"
    ],
    addons: [
      "Toy Train Ride",
      "BBQ / Grill",
      "Candle Light Dinner",
      "Photoshoot",
      "Adventure activities"
    ]
  }
};






async function updateReview(bookingId, review) {
  await db.send(new UpdateCommand({
    TableName: "ootygo_bookings",
    Key: { bookingId },
    UpdateExpression: "set review = :r",
    ExpressionAttributeValues: {
      ":r": review
    }
  }));
}


export const handler = async (event) => {

  // // 🔥 WEBHOOK ROUTE
  // if (event.rawPath === "/webhook") {
  //   return handleWebhook(event);
  // }

  // DELETE BOOKING
  if (event.requestContext?.http?.method === "DELETE") {

    const { DeleteCommand } = await import("@aws-sdk/lib-dynamodb");

    let body = {};

    try {
      body = event.body
        ? (typeof event.body === "string"
          ? JSON.parse(event.body)
          : event.body)
        : {};
    } catch (err) {
      console.error("Invalid JSON:", event.body);
      return send({ error: "Invalid JSON" }, 400);
    }
    const bookingId = body.bookingId;
    const paymentId = body?.paymentId;
    const amount = body?.amount || 0;

    console.log("FINAL DATA:", { bookingId, paymentId, amount });

    if (!bookingId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "bookingId required" })
      };
    }

    await db.send(
      new DeleteCommand({
        TableName: "ootygo_bookings",
        Key: { bookingId }
      })
    );

    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "OPTIONS,POST,GET,PATCH,PUT,DELETE"
      },
      body: JSON.stringify({ success: true })
    };
  }

  if (event.requestContext?.http?.method === "GET") {
    try {

      const result = await db.send(
        new ScanCommand({
          TableName: "ootygo_bookings"
        })
      );

      // ✅ ALWAYS RETURN ARRAY
      const items = result.Items || [];

      return {
        statusCode: 200,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Content-Type": "application/json"
        },
        body: JSON.stringify(items)
      };

    } catch (error) {

      console.error("Scan error:", error);

      return {
        statusCode: 500,
        body: JSON.stringify({ error: "Failed to fetch bookings" })
      };
    }
  }
  if (event.requestContext?.http?.method === "PUT") {

    let body = {};

    try {
      body = event.body
        ? (typeof event.body === "string"
          ? JSON.parse(event.body)
          : event.body)
        : {};
    } catch (err) {
      console.error("Invalid JSON:", event.body);
      return send({ error: "Invalid JSON" }, 400);
    }
    const { bookingId, status } = body;

    if (!bookingId || !status) {
      return send({ error: "bookingId and status required" }, 400);
    }

    await db.send(new UpdateCommand({
      TableName: "ootygo_bookings",
      Key: { bookingId },
      UpdateExpression: "SET #s = :status",
      ExpressionAttributeNames: {
        "#s": "status"
      },

      ExpressionAttributeValues: {
        ":status": status
      }
    }));

    return send({ success: true });
  }

  if (event.requestContext?.http?.method === "OPTIONS") {
    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "OPTIONS,POST,GET,PUT,PATCH,DELETE"
      },
      body: ""
    };
  }

  if (event.requestContext?.http?.method === "PATCH") {
    let body = {};

    try {
      body = event.body
        ? (typeof event.body === "string"
          ? JSON.parse(event.body)
          : event.body)
        : {};
    } catch (err) {
      console.error("Invalid JSON:", event.body);
      return send({ error: "Invalid JSON" }, 400);
    }
    console.log("PATCH BODY:", body); // 🔥 debug

    await updateReview(body.bookingId, body.review);

    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "OPTIONS,POST,GET,PUT,PATCH,DELETE"
      },
      body: JSON.stringify({ success: true })
    };
  }


  console.log("🚀 NEW CODE RUNNING");
  try {
    let WEBSITE_JSON = null;
    let body = {};

    try {
      body = event.body
        ? (typeof event.body === "string"
          ? JSON.parse(event.body)
          : event.body)
        : {};
    } catch (err) {
      console.error("Invalid JSON:", event.body);
      return send({ error: "Invalid JSON" }, 400);
    }
    const rawMessage = (body.message || "").trim();
    const apiKey = process.env.OPENROUTER_API_KEY;


    let correctedText = rawMessage;

    if (apiKey) {
      correctedText = await correctUserText(rawMessage, apiKey);
    }

    let message = correctedText.toLowerCase().trim();


    if (flow.step === "idle") {

      const menuMap = {
        "1": "package",
        "2": "room",
        "3": "cab",
        "4": "trip plan",
        "5": "collab"
      };

      const cleanMsg = message.trim();

      if (menuMap[cleanMsg]) {
        message = menuMap[cleanMsg];
      }

    }


    // 🚨 STOP AI when flow is active
    const flowActiveSteps = [
      "waitingDuration",
      "waitingMembers",
      "waitingDates",
      "waitingRoomType"

    ];

    if (flowActiveSteps.includes(flow.step)) {
      console.log("Flow active:", flow.step);
    }

    // ✅ STEP 2: FULL PACKAGE MESSAGE DETECTION
    const fullDuration = extractDuration(message);
    const fullMembers = extractMembers(message);
    const fullDates = extractDates(message);

    if (
      message.includes("package") &&
      fullDuration &&
      fullMembers
    ) {

      flow.step = "idle";

      bookingSession.duration = fullDuration;
      bookingSession.people = fullMembers;

      if (fullDates && fullDates.length === 2) {

        bookingSession.dates =
          `${fullDates[0]} to ${fullDates[1]}`;

        bookingSession.dateDetails =
          getDateRangeDetails(fullDates[0], fullDates[1]);

      }

      bookingSession.roomType = "Standard";

      bookingSession.rooms =
        calculateRoomsForPeople(
          bookingSession.people,
          bookingSession.roomType
        );

      return showFinalPackageSummary();
    }
    // START PACKAGE FLOW
    if (
      message === "package details" ||
      message === "package" ||
      message === "book package"
    ) {

      flow.step = "waitingDuration";

      return send({
        type: "options",
        text: "📦 Please select package duration:",
        options: [
          "2 Days 1 Night",
          "3 Days 2 Nights",
          "4 Days 3 Nights"
        ]
      });
    }


    if (flow.step === "waitingDuration") {

      const duration = extractDuration(message);

      if (!duration) {
        return send({
          type: "text",
          reply: "Please select valid duration"
        });
      }

      bookingSession.duration = duration;
      flow.step = "waitingMembers";

      return send({
        type: "member_selector",
        data: {
          text: "👥 Select number of members",
          value: 1,
          min: 1,
          max: 50
        }
      });
    }

    if (flow.step === "waitingMembers") {

      const members = extractMembers(message);

      if (!members) {

        return send({
          type: "member_selector",
          data: {
            text: "👥 Select number of members",
            value: bookingSession.people || 1,
            min: 1,
            max: 50
          }
        });

      }

      bookingSession.people = members;

      flow.step = "waitingDates";

      return send({
        type: "date_picker",
        text: "📅 Please select travel dates"
      });

    }


    // ===============================
    // STEP 3: WAITING DATES
    // ===============================
    if (flow.step === "waitingDates") {

      const dates = extractDates(message);

      if (!dates || dates.length !== 2) {

        return send({
          type: "date_picker",
          text: "📅 Please select travel dates"
        });

      }

      bookingSession.dates =
        `${dates[0]} to ${dates[1]}`;

      bookingSession.dateDetails =
        getDateRangeDetails(
          dates[0],
          dates[1]
        );
      if (!bookingSession.dateDetails || bookingSession.dateDetails.length === 0) {
        return send({
          type: "text",
          reply: "❌ Invalid or past dates selected.\nPlease choose valid dates."
        });
      }
      const calculatedDuration =
        calculateDurationFromDates(
          bookingSession.dateDetails
        );

      const selectedDays = getDaysFromDuration(bookingSession.duration);
      const actualDays = bookingSession.dateDetails.length;

      console.log("Selected Days:", selectedDays);
      console.log("Actual Days:", actualDays);

      if (selectedDays && actualDays !== selectedDays) {
        return send({
          type: "text",
          reply:
            `⚠ Duration mismatch detected.
        
        You selected: ${bookingSession.duration.toUpperCase()}
        But your dates equal: ${actualDays}D ${actualDays - 1}N
        
        Please select correct dates.`
        });
      }

      flow.step = "waitingPickup";

      return send({
        type: "options",
        text:
          `📅 Dates noted: ${bookingSession.dates}
      
      📍 Select pickup & drop location:
      (Default: Ooty)`,
        options: [
          "Coimbatore",
          "Mettupalayam",
          "Mysuru",
          "Ooty"
        ]
      });

    }

    // ===============================
    // STEP: WAITING PICKUP
    // ===============================
    if (flow.step === "waitingPickup") {

      const validLocations = [
        "coimbatore",
        "mettupalayam",
        "mysuru",
        "ooty"
      ];

      if (!validLocations.includes(message)) {

        return send({
          type: "options",
          text:
            `📍 Please select pickup & drop location:
(Default: Ooty)`,

          options: [
            "Coimbatore",
            "Mettupalayam",
            "Mysuru",
            "Ooty"
          ]
        });

      }

      bookingSession.pickup =
        message.charAt(0).toUpperCase() +
        message.slice(1);

      flow.step = "waitingVehicle";

      return send({
        type: "options",
        text:
          `📍 Pickup & Drop: ${bookingSession.pickup}
    
    🚕 Please select vehicle:`,
        options: [
          "Sedan (4+1)",
          "Ciaz (4+1)",
          "Ertiga (7+1)",
          "Innova (7+1)",
          "Crysta (13+1)",
          "TT14 (13+1)",
          "TT18 (22+1)"
        ]
      });
    }

    const ROOM_PRICING = {
      standard: {
        normal: 3000,
        mid: 3000,
        busy: 3000
      },
      luxury: {
        normal: 4000,
        mid: 4000,
        busy: 5500
      }
    };

    if (flow.step === "waitingVehicle") {

      const vehicleMap = {
        "sedan (4+1)": "sedan",
        "ciaz (4+1)": "ciaz",
        "ertiga (7+1)": "ertiga",
        "innova (7+1)": "innova",
        "crysta (13+1)": "crysta",
        "tt14 (13+1)": "tt14",
        "tt18 (22+1)": "tt18"
      };

      const vehicleKey = message.toLowerCase().trim();

      const vehicle = vehicleMap[vehicleKey];

      if (!vehicle) {
        return send({
          type: "options",
          text: "🚕 Please select a valid vehicle:",
          options: [
            "Sedan (4+1)",
            "Ciaz (4+1)",
            "Ertiga (7+1)",
            "Innova (7+1)",
            "Crysta (13+1)",
            "TT14 (13+1)",
            "TT18 (22+1)"
          ]
        });
      }

      bookingSession.vehicle = vehicle;

      const duration = bookingSession.duration;
      const pickup = bookingSession.pickup.toLowerCase();

      const price =
        VEHICLE_PACKAGE_PRICE?.[duration]?.[pickup]?.[vehicle];

      if (!price) {
        console.log("DEBUG:", duration, pickup, vehicle);

        return send({
          type: "text",
          reply: "Vehicle price not available."
        });
      }

      bookingSession.vehiclePrice = price;

      flow.step = "waitingRoomType";

      return send({
        type: "options",
        text:
          `🚕 Vehicle selected: ${message}
   
    
    🏨 Please select room type:`,

        options: ["Standard", "Luxury"]
      });

    }

    if (flow.step === "waitingRoomType") {

      if (message !== "standard" && message !== "luxury") {

        return send({
          type: "options",
          text: "🏨 Please select room type:",
          options: ["Standard", "Luxury"]
        });

      }
      bookingSession.roomType =
        message === "standard"
          ? "Standard"
          : "Luxury";


      // auto calculate default rooms
      const autoRooms =
        calculateRoomsForPeople(
          bookingSession.people,
          bookingSession.roomType
        );

      bookingSession.rooms = autoRooms;

      flow.step = "waitingRoomCount";

      return send({
        type: "member_selector",
        data: {
          text:
            `🏨 Select number of rooms
(Default: ${autoRooms} auto-calculated)`,
          value: autoRooms,
          min: 1,
          max: 20
        }
      });

    }
    if (flow.step === "waitingRoomCount") {

      const rooms = extractMembers(message);

      // ❌ invalid input
      if (!rooms) {
        return send({
          type: "member_selector",
          data: {
            text: "🏨 Select number of rooms",
            value: bookingSession.rooms || 1,
            min: 1,
            max: 20
          }
        });
      }

      // ✅ save rooms
      bookingSession.rooms = rooms;

      // ✅ BACKEND ROOM PRICING (NO data.json)
      const roomType = bookingSession.roomType?.toLowerCase();
      const roomCount = bookingSession.rooms || 1;

      const pricePerRoom =
        ROOM_PRICING?.[roomType]?.normal || 0;

      // ✅ FINAL ROOM PRICE (NO days multiplication)
      bookingSession.roomPrice = pricePerRoom * roomCount;

      console.log("ROOM DEBUG:", {
        roomType,
        roomCount,
        pricePerRoom,
        finalRoomPrice: bookingSession.roomPrice
      });

      // ✅ CONTINUE FLOW
      flow.step = "showSummary";
      return showFinalPackageSummary();
    }


    // ===============================
    // STEP 6: EXTRA CAMPFIRE
    // ===============================
    if (flow.step === "waitingAddonCampfire") {
      if (message === "yes") {

        bookingSession.extraCampfire = true;

        // Already included in 2d1n package
        if (bookingSession.duration === "2d 1n") {
          bookingSession.extraCampfirePrice = 0;
        } else {
          bookingSession.extraCampfirePrice = ADDON_PRICES.campfire;
        }
      }

      if (message === "no") {
        bookingSession.extraCampfire = false;
        bookingSession.extraCampfirePrice = 0;
      }

      flow.step = "waitingAddonBBQ";

      return send({
        type: "bbq_selector",
        data: {
          text:
            `🍖 BBQ Add-on

₹800 per kg
Minimum 3 kg required

Select BBQ quantity`,
          value: 3,
          min: 3,
          max: 20
        }
      });

    }

    // ===============================
    // BBQ ADDON STEP
    // ===============================
    if (flow.step === "waitingAddonBBQ") {

      const msg = String(message || "").trim();

      if (msg === "bbq_no") {
        bookingSession.bbqKg = 0;
        bookingSession.bbqPrice = 0;
      }

      else if (msg.startsWith("bbq_yes_")) {

        const parts = msg.split("_");
        const kg = parseInt(parts[2], 10);

        if (!kg || isNaN(kg)) {
          return send({
            type: "text",
            reply: "Invalid BBQ quantity. Please try again."
          });
        }

        bookingSession.bbqKg = kg;
        bookingSession.bbqPrice = kg * ADDON_PRICES.bbqPerKg;
      }

      else {
        return send({
          type: "bbq_selector",
          data: {
            text: `🍖 BBQ Add-on

₹800 per kg
Minimum 3 kg required

Select BBQ quantity`,
            value: 3,
            min: 3,
            max: 20
          }
        });
      }

      flow.step = "waitingEmail";

      return send({
        type: "text",
        reply: "📧 Please enter your email address"
      });
    }


    if (flow.step === "waitingEmail") {

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(message)) {
        return send({
          type: "text",
          reply: "Please enter a valid email address."
        });
      }

      bookingSession.email = message;

      flow.step = "waitingMobile";

      return send({
        type: "text",
        reply: "📱 Please enter your mobile number"
      });
    }


    if (flow.step === "waitingMobile") {

      const mobileRegex = /^[6-9]\d{9}$/;

      if (!mobileRegex.test(message)) {
        return send({
          type: "text",
          reply: "Please enter a valid 10 digit mobile number."
        });
      }

      bookingSession.mobile = message;


      const roomTotal = bookingSession.roomPrice || 0;
      const vehicleTotal = bookingSession.vehiclePrice || 0;

      // ✅ DEFINE HERE (IMPORTANT)
      let foodCost = 0;
      let campfireCost = 0;

      if (bookingSession.duration === "2d 1n") {
        foodCost = 1200;
        campfireCost = 800;
      }
      else if (bookingSession.duration === "3d 2n") {
        foodCost = 2400;
        campfireCost = 800;
      }
      else if (bookingSession.duration === "4d 3n") {
        foodCost = 3200;
        campfireCost = 800;
      }

      const addonTotal =
        (bookingSession.extraCampfirePrice || 0) +
        (bookingSession.bbqPrice || 0);

      // ✅ FINAL CALCULATION
      const baseTotal =
        roomTotal +
        vehicleTotal +
        foodCost +
        campfireCost +
        addonTotal;

      const commission = Math.round(baseTotal * 0.15);
      const grandTotal = baseTotal + commission;

      bookingSession.total = grandTotal;
      bookingSession.commission = commission;

      const perHeadPrice =
        Math.round(grandTotal / bookingSession.people);

      const advanceAmount =
        Math.round(grandTotal * 0.30);

      const balanceAmount =
        grandTotal - advanceAmount;

      flow.step = "finalConfirm";

      return send({
        type: "confirm_button",
        reply:
          `Package details :

Package details for ${bookingSession.duration
            .replace("d", " days ")
            .replace("n", " night")}

Cost: Rs. ${perHeadPrice}/- per head

Members: ${bookingSession.people}

Inclusion:

${bookingSession.pickup} busstand pickup and drop

Accommodation: ${bookingSession.roomType} rooms

${bookingSession.duration.split(" ")[0]} days of site seeing

Ooty, Coonoor, Pykara

2 times Breakfast, dinner non veg

1 Night campfire 🔥

Check in: 12 pm
Check out: 10 am

Exclusion:

Park entry tickets
Lunch

------------

Grand Total: ₹${grandTotal}

Advance payable for confirmation: ₹${advanceAmount}

Balance due at check in: ₹${balanceAmount}

T&C apply`,
        link: "https://www.ootygo.com/Terms",
        buttonText: "✅ Confirm Booking"
      });

    }


    if (
      flow.step === "finalConfirm" &&
      (message === "confirm" || message === "confirm booking")
    ) {
      if (!bookingSession.total) {
        return send({
          type: "text",
          reply: "Booking details missing."
        });
      }

      console.log("Saving booking:", bookingSession);

      let bookingId;

      try {
        bookingId = await saveBooking(bookingSession, bookingSession.total);
        console.log("Booking saved:", bookingId);
      } catch (err) {
        console.error("Dynamo error:", err);

        return send({
          type: "text",
          reply: "Booking failed. Try again."
        });
      }

      // ✅ MOVE TO PAYMENT STEP
      flow.step = "payment";
      console.log("🚀 Sending bookingId:", bookingId);

      const grandTotal = bookingSession.total;

const advanceAmount = Math.round(grandTotal * 0.30);

const balanceAmount = grandTotal - advanceAmount;

      return send({
        type: "payment",
        reply: "Complete your booking payment",
        data: {
          advanceAmount: advanceAmount,   // ✅ FIX HERE
          amount: grandTotal,             // optional
          balanceAmount: balanceAmount,   // optional
          bookingSession: bookingSession, // optional (for WhatsApp)
          name: bookingSession.email,
          email: bookingSession.email,
          mobile: bookingSession.mobile,
          bookingId: bookingId
        }
      });
    }


    if (!WEBSITE_JSON) {
      const res = await fetch("https://ootymessagebot.netlify.app/data.json");
      WEBSITE_JSON = await res.json();
    }

    const extractedDates = extractDates(message);
    const extractedDuration = extractDuration(message);
    const extractedMembers = extractMembers(message);

    if (
      extractedDates &&
      extractedDates.length === 2 &&
      flow.step !== "waitingDates"
    ) {

      const start = extractedDates[0];
      const end = extractedDates[1];

      bookingSession.dates = `${start} to ${end}`;
      bookingSession.dateDetails =
        getDateRangeDetails(start, end);

      if (extractedDuration) {
        bookingSession.duration = extractedDuration;
      }

      if (extractedMembers) {
        bookingSession.people = extractedMembers;
      }

      console.log("Saved:", bookingSession);

      if (
        flow.step === "idle" &&
        bookingSession.duration &&
        bookingSession.people &&
        bookingSession.dateDetails
      ) {

        bookingSession.roomType = "Standard";

        bookingSession.rooms =
          calculateRoomsForPeople(
            bookingSession.people,
            bookingSession.roomType
          );

        return showFinalPackageSummary();
      }

      flow.step = "waitingPickup";

      return send({
        type: "options",
        text:
          `📅 Dates noted: ${bookingSession.dates}
      
      📍 Select pickup & drop location
      (Default: Ooty)`,
        options: [
          "Coimbatore",
          "Mettupalayam",
          "Mysuru",
          "Ooty"
        ]
      });
    }
    const words = message.split(/\s+/);
    const context = body.context || {};
    const packageType = (context.packageType || "").toLowerCase();
    const detectedDayType = detectDayType(message);
    const peopleCount = extractPeopleCount(message);

    let duration = extractDuration(message);
    const members = extractMembers(message);

    if (
      isBookingQuery(message) &&
      duration &&
      members &&
      extractDates(message)
    ) {

      const dates = extractDates(message);
      const datesInThisMessage = extractDates(message);

      if (members) bookingSession.people = members;


      if (!duration && bookingSession.dateDetails) {
        duration = calculateDurationFromDates(bookingSession.dateDetails);
      }

      if (!duration && !bookingSession.dateDetails) {
        return send({
          type: "text",
          reply:
            "Please give full details.\nExample: package details for 2 days 1 night for 2 members"
        });
      }

      bookingSession.duration = duration;

      let packageType = autoSelectPackageByPeople(bookingSession.people);

      if (!packageType) {
        packageType = "customizable";
      }

      const durationKey = duration.toLowerCase();

      let priceTable, title;
      if (packageType === "private group") {
        priceTable = PRIVATE_GROUP;
        title = `Private Group (${duration.toUpperCase()})`;
      }
      else if (packageType === "couples") {
        priceTable = COUPLES;
        title = `Couples Package (${duration.toUpperCase()})`;
      }
      else if (packageType === "friends & family") {
        priceTable = FAMILY_AND_FRIENDS;
        title = `Friends & Family Package (${duration.toUpperCase()})`;
      }
      else {
        priceTable = CUSTOMIZABLE;
        title = `Customizable Package (${duration.toUpperCase()})`;
      }


      const priceObj = priceTable[durationKey];
      if (!priceObj) {
        return send({ type: "text", reply: "Package pricing not available." });
      }

      let perPersonPrice =
        Number(priceObj.offer.replace(/[₹,]/g, ""));

      // 👉 ADD THIS BLOCK
      if (bookingSession.duration === "2d 1n") {
        const foodCost = 1200;
        const campfireCost = 800;


      }

      bookingSession.packageSelected = title;
      bookingSession.packageConfirmed = false;


      const autoCab = autoSelectCabByPeople(bookingSession.people);
      if (autoCab) {
        flow.selectedCab = autoCab;
        flow.selectedCabPrice = CAB_PRICE_MAP[autoCab] || 0;
      }


      if (bookingSession.dateDetails) {

        if (!WEBSITE_JSON) {
          const res = await fetch("https://ootymessagebot.netlify.app/data.json");
          WEBSITE_JSON = await res.json();
        }

        const roomResult = calculateRoomTotal(
          bookingSession.dateDetails,
          bookingSession.roomType,
          bookingSession.rooms,
          WEBSITE_JSON.rooms
        );

        if (roomResult) {
          bookingSession.roomPrice = roomResult.total;
        }
      }


      const details = PACKAGE_DETAILS[packageType];
      flow.step = "packageShown";

      if (!details) {
        return send({
          type: "text",
          reply: "Package details not available. Please try again."
        });
      }

      return send({
        type: "text",
        reply:
          `📦 Package Details
      
      Package: ${title}
      Duration: ${duration.toUpperCase()}
      Members: ${bookingSession.people}

      ${datesInThisMessage ? `Dates: ${bookingSession.dates}` : ""}

      Price per person: ₹${perPersonPrice}
            
      Inclusions:
      ${details.inclusions.map(i => `• ${i}`).join("\n")}
      
      Exclusions:
      ${details.exclusions.map(e => `• ${e}`).join("\n")}
      
      Add-ons:
      ${details.addons.map(a => `• ${a}`).join("\n")}
      
      Do you want to confirm this package?
      Type: Yes / Confirm`
      });
    }

    const ADDON_PRICES = {
      campfire: 1500,
      bbqPerKg: 800,
      bbqMinKg: 3
    };

    // if (
    //   bookingSession.packageSelected &&
    //   bookingSession.packageConfirmed === false &&
    //   flow.step === "packageShown" &&
    //   ["yes", "confirm package"].includes(message)
    // ) {
    //   bookingSession.packageConfirmed = true;
    //   flow.step = "waitingCabAnswer";

    //   return send({
    //     type: "text",
    //     reply:
    //       "✅ Package confirmed.\n🚕 Would you like to see cab details? Yes / No"
    //   });
    // }



    if (peopleCount) {
      bookingSession.people = peopleCount;
    }



    if (
      flow.step === "roomSelection" &&
      (message.includes("standard") || message.includes("luxury"))
    ) {

      bookingSession.roomType =
        message.includes("standard") ? "Standard" : "Luxury";

      if (!bookingSession.dateDetails || !bookingSession.people) {
        return send({
          type: "text",
          reply: "Missing dates or members."
        });
      }

      if (!WEBSITE_JSON) {
        const res = await fetch("https://ootymessagebot.netlify.app/data.json");
        WEBSITE_JSON = await res.json();
      }

      bookingSession.rooms = calculateRoomsForPeople(
        bookingSession.people,
        bookingSession.roomType
      );

      const roomResult = calculateRoomTotal(
        bookingSession.dateDetails,
        bookingSession.roomType,
        bookingSession.rooms,
        WEBSITE_JSON.rooms
      );

      if (!roomResult) {
        return send({
          type: "text",
          reply: "Unable to calculate room price."
        });
      }

      const roomTotal = bookingSession.roomPrice || 0;
      const vehicleTotal = bookingSession.vehiclePrice || 0;

      const grandTotal = roomTotal + vehicleTotal;

      bookingSession.total = grandTotal;

      bookingSession.roomPrice = roomResult.total; // for info only



      flow.step = "summary";

      return send({
        type: "confirm_button",
        reply:
          `📦 PACKAGE CALCULATED
      
      Package: ${bookingSession.packageSelected}
      Duration: ${bookingSession.duration?.toUpperCase()}
      Members: ${bookingSession.people}
      Dates: ${bookingSession.dates}
      
      ━━━━━━━━━━━━━━
      🏨 Stay: Included
      🚕 Private Cab: Included
      🍽 Breakfast & Dinner: Included
      🏞 Sightseeing: Included
      🔥 Campfire: Included
      ━━━━━━━━━━━━━━
      
      📦 Package Price (Per Person): ₹${bookingSession.total || 0}


      👥 Total Members: ${bookingSession.people}
      

      💰 GRAND TOTAL (All Inclusive): ₹${packageTotal}
      
      No extra charges.`,

        buttonText: "✅ Confirm Booking"
      });
    }



    if (
      bookingSession.pendingRoomSelection &&
      (
        message === "yes" ||
        message === "select" ||
        message.includes("standard") ||
        message.includes("luxury")
      )
    ) {

      bookingSession.roomType = bookingSession.pendingRoomSelection;
      bookingSession.pendingRoomSelection = null;

      if (!bookingSession.dateDetails) {
        return send({
          type: "text",
          reply: "Please provide travel dates first."
        });
      }

      if (!bookingSession.people) {
        return send({
          type: "text",
          reply: "Please provide number of members."
        });
      }

      bookingSession.rooms = calculateRoomsForPeople(
        bookingSession.people,
        bookingSession.roomType
      );

      const roomResult = calculateRoomTotal(
        bookingSession.dateDetails,
        bookingSession.roomType,
        bookingSession.rooms,
        WEBSITE_JSON.rooms
      );

      if (!roomResult) {
        return send({
          type: "text",
          reply: "Unable to calculate room price."
        });
      }

      bookingSession.roomPrice = roomResult.total;

      return send({
        type: "text",
        reply:
          `✅ ${bookingSession.roomType} Room selected.
    
    🏨 Rooms Required: ${bookingSession.rooms}
    
    ${roomResult.breakdown.map(d =>
            `• ${d.date} (${d.type.toUpperCase()})
    ₹${d.price} × ${d.rooms} = ₹${d.total}`
          ).join("\n")}
    
    Room Total: ₹${roomResult.total}
    
    Type: Final Confirm`
      });
    }


    if (bookingSession.roomType && !bookingSession.dateDetails) {

      return send({
        type: "text",
        reply:
          `✅ ${bookingSession.roomType} Room selected.
      
      Please provide your travel dates.
      Example:
      "Feb 5 to Feb 7"`
      });
    }


    if (!WEBSITE_JSON) {
      const res = await fetch("https://ootymessagebot.netlify.app/data.json");
      WEBSITE_JSON = await res.json();
    }


    if (
      bookingSession.people &&
      bookingSession.roomType &&
      !bookingSession.rooms
    ) {
      bookingSession.rooms = calculateRoomsForPeople(
        bookingSession.people,
        bookingSession.roomType
      );
    }



    if (message === "final_confirm" || message === "done") {

      if (!bookingSession.dateDetails || !bookingSession.roomType) {
        return send({
          type: "text",
          reply: "Please select room type and travel dates."
        });
      }

      if (!bookingSession.rooms) {
        bookingSession.rooms = calculateRoomsForPeople(
          bookingSession.people,
          bookingSession.roomType
        );
      }

      const roomResult = calculateRoomTotal(
        bookingSession.dateDetails,
        bookingSession.roomType,
        bookingSession.rooms,
        WEBSITE_JSON.rooms
      );


      return send({
        type: "text",
        reply:
          `📋 Booking Summary

                Guests: ${bookingSession.people}
                Dates: ${bookingSession.dates}

                Package: ${bookingSession.packageSelected}
                Package Price: ₹${packageTotal}

                Room: ${bookingSession.roomType}
                Rooms: ${bookingSession.rooms}
                Room Total: ₹${roomTotal}

                Cab: ₹${cabTotal}
                Sightseeing: ₹${sightseeingTotal}

                GRAND TOTAL: ₹${grandTotal}

                Type: Confirm to proceed on WhatsApp`
      });


      const roomBreakdownText = roomResult.breakdown
        .map(d =>
          `• ${d.date} (${d.type.toUpperCase()})
      ₹${d.price} × ${d.rooms} = ₹${d.total}`
        )
        .join("\n");

      const phone = "919655062118";
      const whatsappText =
        `Hello OotyGo 👋
      
      Package details :
      
      Package details for ${bookingSession.duration
          .replace("d", " days ")
          .replace("n", " night")}
      
      Cost: Rs. ${perHeadPrice}/- per head

      Members: ${bookingSession.people}

      Inclusion:
      
      ${bookingSession.pickup} busstand pickup and drop
      
      Accommodation: ${bookingSession.roomType} rooms
      
      ${bookingSession.duration.split(" ")[0]} days of site seeing
      
      Ooty, Coonoor, Pykara
      
      2 times Breakfast, dinner non veg
      
      1 Night campfire 🔥
      
      Check in: 12 pm
      Check out: 10 am
      
      Exclusion:
      
      Park entry tickets
      Lunch
      
      ------------
      
      Grand Total: ₹${grandTotal}
      
      Advance payable for confirmation: ₹${advanceAmount}
      
      Balance due at check in: ₹${balanceAmount}
      
      T&C apply:
      https://www.ootygo.com/Terms
      
      Please confirm availability.`;

      const whatsappLink =
        `https://wa.me/${phone}?text=${encodeURIComponent(whatsappText)}`;

      return send({
        type: "whatsapp",
        reply: "Click below to confirm your booking on WhatsApp",
        link: whatsappLink
      });
    }


    if (
      message.includes("Standard room") || message.includes("standard room")
      || message.includes("Standard Room") || message.includes("standard Rooms") &&
      (message === "price" || message === "pricing")
    ) {
      bookingSession.pendingRoomSelection = "Standard";

      return send({
        type: "text",
        reply:
          `💰 Standard Room Price:
    Normal Day – ₹1500
    Mid Day – ₹2000
    Busy Day – ₹2500
    
    Would you like to select this room?
Type: Yes / Select / Standard`
      });
    }

    if (
      message.includes("luxury room") || message.includes("Luxury room")
      || message.includes("luxury Room") || message.includes("luxury Rooms") &&
      (message === "price" || message === "pricing")
    ) {
      bookingSession.pendingRoomSelection = "Luxury";

      return send({
        type: "text",
        reply:
          `💰 Luxury Room Price:
    Normal Day – ₹2500
    Mid Day – ₹3000
    Busy Day – ₹3500
    
    Would you like to select this room?
Type: Yes / Select / Luxury.`
      });
    }



    if (
      flow.step === "packageShown" &&
      (message === "yes" || message === "confirm")
    ) {
      bookingSession.packageConfirmed = true;
      flow.step = "roomSelection";

      return send({
        type: "text",
        reply:
          `✅ Package confirmed.
    
    🏨 Please choose room type:
    • Standard Room (Max 4 persons)
    • Luxury Room (Max 3 persons)
    
    Type: Standard or Luxury`
      });
    }








    if (flow.step === "waitingCabAnswer") {

      if (["yes", "y"].includes(message)) {
        flow.step = "cab";

        return send({
          type: "options",
          text: "🚕 Please choose cab type:",
          options: ["4+1", "7+1", "13+1", "22+1"]
        });
      }

      if (["no", "skip"].includes(message)) {
        flow.step = "waitingSightseeingAnswer";

        return send({
          type: "text",
          reply: "🏞 Would you like to see sightseeing details? Yes / No"
        });
      }
    }


    if (flow.step === "waitingSightseeingAnswer") {

      if (message === "yes") {
        flow.step = "sightseeing";

        return send({
          type: "options",
          text: "Choose sightseeing location:",
          options: ["Ooty", "Coonoor", "Pykara", "Mudumalai", "Kothagiri", "Avalanchi"]
        });
      }

      if (message === "no") {
        flow.step = "waitingRoomAnswer";

        return send({
          type: "text",
          reply: "🏨 Would you like to see room details? Yes / No"
        });
      }
    }


    if (flow.step === "waitingRoomAnswer") {

      if (message === "yes") {
        flow.step = "room";

        return send({
          type: "text",
          reply:
            `🏨 Room Options Available:
        • Standard Room – Max 4 persons
        • Luxury Room – Max 3 persons

        Type: Standard room or Luxury room`
        });
      }

      if (message === "no") {
        flow.step = "booking";

        return send({
          type: "text",
          reply: "✅ Skipping room details. You can proceed with booking anytime."
        });
      }
    }



    if (flow.step === "waitingSightseeing") {

      if (message === "yes") {
        flow.step = "sightseeing";
        return send({
          type: "options",
          text: "Choose sightseeing location:",
          options: ["Ooty", "Coonoor", "Pykara", "Mudumalai", "Kothagiri", "Avalanchi"]
        });
      }

      if (message === "no") {
        flow.step = "room";
        return send({
          type: "text",
          reply: "🏨 Would you like to see room details? Yes / No"
        });
      }
    }


    if (
      flow.step === "room" &&
      (message.includes("standard") || message.includes("luxury"))
    ) {

      bookingSession.roomType =
        message.includes("standard") ? "Standard" : "Luxury";

      if (!bookingSession.dateDetails) {
        return send({
          type: "text",
          reply: "Please provide travel dates first."
        });
      }

      if (!bookingSession.people) {
        return send({
          type: "text",
          reply: "Please provide number of members first."
        });
      }

      bookingSession.rooms = calculateRoomsForPeople(
        bookingSession.people,
        bookingSession.roomType
      );

      const roomResult = calculateRoomTotal(
        bookingSession.dateDetails,
        bookingSession.roomType,
        bookingSession.rooms,
        WEBSITE_JSON.rooms
      );

      if (!roomResult) {
        return send({
          type: "text",
          reply: "Unable to calculate room price."
        });
      }

      bookingSession.roomPrice = roomResult.total;

      flow.step = "summary";

      return send({
        type: "text",
        reply:
          `🏨 ROOM DETAILS

Room Type: ${bookingSession.roomType}
Rooms Required: ${bookingSession.rooms}

${roomResult.breakdown.map(d =>
            `• ${d.date} (${d.type.toUpperCase()})
₹${d.price} × ${d.rooms} = ₹${d.total}`
          ).join("\n")}

Room Total: ₹${roomResult.total}

Type: Final Confirm`
      });
    }







    if (
      (message.includes("price") || message.includes("cost")) &&
      extractCabSeat(message)
    ) {

      if (!WEBSITE_JSON) {
        const res = await fetch("https://ootymessagebot.netlify.app/data.json");
        WEBSITE_JSON = await res.json();
      }

      const seat = extractCabSeat(message);
      const location = extractLocation(message);

      if (!location) {
        return send({
          type: "text",
          reply: "Please specify location. Example: 7+1 price in Ooty"
        });
      }

      const cabData = WEBSITE_JSON.cab_local_sightseeing?.[seat];

      if (!cabData) {
        return send({
          type: "text",
          reply: "Cab type not found."
        });
      }

      const price = cabData.prices?.[location];

      if (!price) {
        return send({
          type: "text",
          reply: "Price not available for this location."
        });
      }

      return send({
        type: "text",
        reply:
          `🚕 ${seat} Cab – ${cabData.type}

Location: ${location.toUpperCase()}
Price: ₹${price}

Local sightseeing only.
Parking and toll extra.
`
      });
    }







    if (flow.step === "sightseeing") {

      // ---------- OOTY ----------
      if (message === "ooty" || message === "Ooty") {
        flow.step = "confirmSightseeing";
        flow.selectedSightseeing = "Ooty";

        return send({
          type: "options",
          title: "Ooty Sightseeing",
          items: [
            "Botanical Garden",
            "Rose Garden",
            "Ooty Lake",
            "Doddabetta Peak",
            "Thread Garden",
            "St. Stephen's Church",
            "Government Museum",
            "Tea Factory & Museum",
            "Nilgiri Mountain Railway",
            "Karnataka Park"
          ],
          followUp: {
            type: "text",
            reply: "Would you like to select this sightseeing? Type: Yes / Select / No"
          }

        });
      }


      if (message === "coonoor" || message === "Coonoor") {
        flow.step = "confirmSightseeing";
        flow.selectedSightseeing = "Coonoor";

        return send({
          type: "options",
          title: "Coonoor Sightseeing",
          items: [
            "MRC Outer View Point",
            "Valley View Point",
            "Sim’s Park",
            "Lamb’s Rock",
            "Dolphin’s Nose",
            "Tea Estates",
            "Droog Fort",
            "Highfield Tea Factory",
            "Ralliah Dam",
            "Law's Falls"
          ],
          followUp: {
            type: "text",
            reply: "Would you like to select this sightseeing? Type: Yes / Select / No"
          }

        });
      }


      if (message === "pykara" || message === "Pykara") {
        flow.step = "confirmSightseeing";
        flow.selectedSightseeing = "Pykara";

        return send({
          type: "options",
          title: "Pykara Sightseeing",
          items: [
            "Pykara Lake",
            "Pykara Falls",
            "Shooting Point",
            "Boat House",
            "Forest Walk"
          ],
          followUp: {
            type: "text",
            reply: "Would you like to select this sightseeing? Type: Yes / Select / No"
          }

        });
      }

      if (message === "mudumalai" || message === "Mudumalai") {
        flow.step = "confirmSightseeing";
        flow.selectedSightseeing = "Mudumalai";

        return send({
          type: "options",
          title: "Mudumalai Sightseeing",
          items: [
            "Wildlife Safari",
            "Elephant Camp",
            "Theppakadu Forest"
          ],
          followUp: {
            type: "text",
            reply: "Would you like to select this sightseeing? Type: Yes / Select / No"
          }

        });
      }


      if (message === "kothagiri" || message === "Kothagiri") {
        flow.step = "confirmSightseeing";
        flow.selectedSightseeing = "Kothagiri";

        return send({
          type: "options",
          title: "Kothagiri Sightseeing",
          items: [
            "Catherine Falls",
            "Rangasamy Peak",
            "Longwood Shola"
          ],
          followUp: {
            type: "text",
            reply: "Would you like to select this sightseeing? Type: Yes / Select / No"
          }

        });
      }


      if (message === "avalanchi" || message === "Avalanchi") {
        flow.step = "confirmSightseeing";
        flow.selectedSightseeing = "Avalanchi";

        return send({
          type: "options",
          title: "Avalanchi Sightseeing",
          items: [
            "Avalanchi Lake",
            "Upper Bhavani",
            "Eco-tourism Trek",
            "Emerald Lake"
          ],
          followUp: {
            type: "text",
            reply: "Would you like to select this sightseeing? Type: Yes / Select / No"
          }

        });
      }
    }


    if (flow.step === "confirmSightseeing") {

      if (["yes", "select"].includes(message)) {
        const place = flow.selectedSightseeing;
        flow.step = "room";

        return send({
          type: "text",
          reply:
            `✅ ${place} sightseeing selected.

🏨 Please choose room type:
• Standard
• Luxury`
        });
      }

      if (["no", "skip"].includes(message)) {
        flow.selectedSightseeing = null;
        flow.step = "sightseeing";

        return send({
          type: "text",
          reply:
            `❌ Sightseeing skipped.
🏞 Please select another sightseeing location.`
        });
      }


    }






    // If user wants cab but didn't specify seat count
    if (
      message === "cab" &&
      !extractCabSeat(message)
    ) {
      return send({
        type: "options",
        text: "🚕 Please choose cab type:",
        options: ["4+1", "7+1", "13+1", "22+1", "Bike"]
      });
    }

    if (message === "4+1" || message === "4+1 seats") {
      flow.step = "confirmCab";
      flow.selectedCab = "4+1";

      return send({
        type: "text",
        reply:
          `🚕 4 + 1 Seater
    9:00 AM – 6:00 PM
    ₹2,499 onwards
    7 to 10 places
    Extra hour: ₹150
    Extra km: ₹20
    
    Would you like to select this cab?
    Type: Yes / Select / No`
      });
    }


    if (message === "7+1" || message === "7+1 seats") {
      flow.step = "confirmCab";
      flow.selectedCab = "7+1";

      return send({
        type: "text",
        reply:
          `🚕 7 + 1 Seater
🕘 9:00 AM – 6:00 PM
💰 ₹4,499 onwards
📍 Covers 5 to 7 places
➕ Extra hour: ₹500
➕ Extra km: ₹50

Would you like to select this cab?
Type: Yes / Select / No`
      });
    }


    if (message === "13+1" || message === "13+1 seats") {
      flow.step = "confirmCab";
      flow.selectedCab = "13+1";

      return send({
        type: "text",
        reply:
          `🚕 13 + 1 Seater
🕘 9:00 AM – 6:00 PM
💰 ₹5,499 onwards
📍 Covers 5 to 7 places
➕ Extra hour: ₹700
➕ Extra km: ₹80
➕ Parking / Toll Extra

Would you like to select this cab?
Type: Yes / Select / No`
      });
    }


    if (message === "22+1" || message === "22+1 seats") {
      flow.step = "confirmCab";
      flow.selectedCab = "22+1";

      return send({
        type: "text",
        reply:
          `🚕 22 + 1 Seater
🕘 9:00 AM – 6:00 PM
💰 ₹6,499 onwards
📍 Covers 5 to 7 places
➕ Extra hour: ₹900
➕ Extra km: ₹90
➕ Parking / Toll Extra

Would you like to select this cab?
Type: Yes / Select / No`
      });
    }


    if (message === "bike") {
      flow.step = "confirmCab";
      flow.selectedCab = "Bike";

      return send({
        type: "text",
        reply:
          `🏍 Bike Rental
🕘 9:00 AM – 6:00 PM
💰 ₹499 onwards
📍 50 KM per day
➕ Extra hour: ₹100
➕ Extra km: ₹10
🪪 License required

Would you like to select this bike?
Type: Yes / Select / No`
      });
    }


    if (flow.step === "confirmCab") {

      if (["yes", "select"].includes(message)) {
        const cab = flow.selectedCab;


        const cabPriceMap = {
          "4+1": 2499,
          "7+1": 4499,
          "13+1": 5499,
          "22+1": 6499,
          "Bike": 499
        };

        flow.selectedCabPrice = cabPriceMap[flow.selectedCab] || 0;
        flow.step = "sightseeing";

        return send({
          type: "options",
          text: "🏞 Please choose sightseeing location:",
          options: ["Ooty", "Coonoor", "Pykara", "Mudumalai", "Kothagiri", "Avalanchi"]
        });

      }

      if (["no", "skip"].includes(message)) {
        flow.selectedCab = null;
        flow.step = "waitingSightseeing";

        return send({
          type: "text",
          reply: `❌ Cab skipped.
🏞 Would you like to see sightseeing details? Yes / No`
        });
      }

      return send({
        type: "text",
        reply: "Please reply Yes / Select / No"
      });
    }


    // ===============================
    // 🤝 COLLAB  (FIXED FORMAT)
    // ===============================
    if (
      message === "collab" ||
      message === "collaboration" ||
      message === "5"
    ) {
      return send({
        type: "collab",
        data: [
          {
            title: "Partner with OotyGo",
            description:
              "Property owners can list cottages, homestays, and tent stays with OotyGo to reach verified travelers and boost seasonal bookings.",
            benefits: [
              "✅ Free listing support",
              "✅ Verified leads",
              "✅ Heritage branding"
            ]
          },
          {
            title: "Cab Operators",
            description:
              "Partner with OotyGo to receive daily cab bookings for sightseeing, transfers, and outstation trips.",
            benefits: [
              "✅ Transparent pricing",
              "✅ WhatsApp leads",
              "✅ Flexible scheduling"
            ]
          },
          {
            title: "Social Media Influencers",
            description:
              "Collaborate with OotyGo to promote local travel, eco-tourism, and heritage stays. Let’s grow together.",
            benefits: [
              "✅ Brand features",
              "✅ Sponsored stays",
              "✅ Cross-promotion"
            ]
          }
        ]
      });
    }

    if (
      message.includes("trip plan") ||
      message.includes("more details") ||
      message.includes("plan") ||
      message.includes("planning")
    ) {

      return send({
        type: "text",
        reply:
          `3-Day Ooty & Coonoor Trip Itinerary
    
    Day 1: Arrival & Ooty Exploration
    - Pickup from Coimbatore
    - Travel to Coonoor → Ooty by train
    - Check-in at Ooty hotel
    - Begin Ooty sightseeing (local attractions)
    - Evening: Return to hotel, enjoy dinner with campfire
    
    Day 2: Pykara Excursion
    - Morning: Breakfast at hotel
    - Head out for Pykara sightseeing (lake, falls, etc.)
    - Evening: Return to hotel
    - Dinner and overnight stay
    
    Day 3: Coonoor & Departure
    - Morning: Breakfast at hotel
    - Check-out from Ooty
    - Proceed to Coonoor sightseeing (tea gardens, viewpoints)
    - Evening: Return to Coimbatore for drop-off
    
    Would you like to book this package?`
      });
    }




    if (message.includes("book") && peopleCount) {
      const standardCap = 4;
      const luxuryCap = 3;

      const standardRooms = Math.ceil(peopleCount / standardCap);
      bookingSession.rooms = standardRooms;
      const luxuryRooms = Math.ceil(peopleCount / luxuryCap);
      bookingSession.rooms = luxuryRooms;

      return send({
        type: "text",
        reply:
          `For ${peopleCount} people:

Recommended:
• ${standardRooms} Standard Rooms (max 4 persons per room)

Alternative:
• ${luxuryRooms} Luxury Rooms (max 3 persons per room)

Please confirm room type to proceed.`
      });
    }

    if (
      flow.step === "finalConfirm" &&
      (message === "confirm" || message === "confirm booking")
    ) {
      if (!bookingSession.total) {
        return send({
          type: "text",
          reply: "Booking details missing."
        });
      }

      console.log("Saving booking:", bookingSession);

      let bookingId;

      try {
        bookingId = await saveBooking(bookingSession, bookingSession.total);
        console.log("Booking saved successfully:", bookingId);
      } catch (err) {
        console.error("DynamoDB save failed:", err);

        return send({
          type: "text",
          reply: "Booking could not be saved. Please try again."
        });
      }

      return send({
        type: "payment",
        reply: "Complete your booking payment",
        data: {
          amount: bookingSession.total, // ✅ correct
          name: bookingSession.email,
          email: bookingSession.email,
          mobile: bookingSession.mobile,
          bookingId: bookingId
        }
      });


      const perHeadPrice =
        Math.round(grandTotal / bookingSession.people);

      const advanceAmount =
        Math.round(grandTotal * 0.30);

      const balanceAmount =
        grandTotal - advanceAmount;

      const phone = "919655062118";

      const whatsappText =
        `Hello OotyGo 👋

Package details :

Package details for ${bookingSession.duration
          .replace("d", " days ")
          .replace("n", " night")}

Cost: Rs. ${perHeadPrice}/- per head

Members: ${bookingSession.people}
Inclusion:

${bookingSession.pickup} busstand pickup and drop

Accommodation: ${bookingSession.roomType} rooms

${bookingSession.duration.split(" ")[0]} days of site seeing

Ooty, Coonoor, Pykara

2 times Breakfast, dinner non veg

1 Night campfire 🔥

Check in: 12 pm
Check out: 10 am

Exclusion:

Park entry tickets
Lunch

------------

Grand Total: ₹${bookingSession.total}

Advance payable for confirmation: ₹${advanceAmount}

Balance due at check in: ₹${balanceAmount}

T&C apply: https://www.ootygo.com/Terms

Please confirm availability.`;

      const whatsappLink =
        `https://wa.me/${phone}?text=${encodeURIComponent(whatsappText)}`;

      return send({
        type: "whatsapp",
        reply: `✅ Booking saved successfully!
        
        Booking ID: ${bookingId}
        
        Click below to confirm your booking on WhatsApp`,
        link: whatsappLink
      });
    }











    // �� Generic pricing help
    if (
      message === "price" ||
      message === "prices" ||
      message === "pricing"
    ) {
      return send({
        type: "text",
        reply:
          `Please tell what pricing you want:
• Room price (standard / luxury)
• Cab price (4+1, 7+1, etc.)
• Pickup price (Mysore / Coimbatore / Mettupalayam)
• Bike rent
• Add-ons (candle light dinner, BBQ, campfire)

Example:
"Standard room price"
"cab price in Ooty"
"Bike rent per day"`
      });
    }



    // 💰 Price calculation for people count
    // 💰 Price calculation for people count
    if (
      !message.includes("package") &&
      (message.includes("people") ||
        message.includes("person") ||
        message.includes("member")) &&
      peopleCount
    ) {

      if (!bookingSession.roomType) {
        return send({
          type: "text",
          reply: "Please select room type first. Example: Standard room price"
        });
      }

      if (!bookingSession.dateDetails) {
        return send({
          type: "text",
          reply: "Please provide travel dates first. Example: Jan 25 to Jan 27"
        });
      }

      if (!WEBSITE_JSON) {
        const res = await fetch("https://ootymessagebot.netlify.app/data.json");
        WEBSITE_JSON = await res.json();
      }

      const roomsNeeded = calculateRoomsForPeople(
        peopleCount,
        bookingSession.roomType
      );

      bookingSession.rooms = roomsNeeded;

      const result = calculateRoomTotal(
        bookingSession.dateDetails,
        bookingSession.roomType,
        roomsNeeded,
        WEBSITE_JSON.rooms
      );

      if (!result) {
        return send({
          type: "text",
          reply: "Unable to calculate price. Please check inputs."
        });
      }

      return send({
        type: "confirm_button",
        reply:
          `💰 Price Estimate

Guests: ${peopleCount}
Room Type: ${bookingSession.roomType}
Rooms Required: ${roomsNeeded}

${result.breakdown.map(b =>
            `• ${b.date} (${b.type.toUpperCase()}): ₹${b.price} × ${b.rooms} = ₹${b.total}`
          ).join("\n")}

Total Amount: ₹${result.total}

Room charges only.
Food, cab and add-ons charged separately.`,

        buttonText: "✅ Confirm Booking"
      });
    }




    // ===============================
    // 🏨 ROOM
    // ===============================
    if (message.includes("room")) {

      if (!WEBSITE_JSON) {
        const res = await fetch("https://ootymessagebot.netlify.app/data.json");
        WEBSITE_JSON = await res.json();
      }

      const standard = WEBSITE_JSON.rooms.standard.prices;
      const luxury = WEBSITE_JSON.rooms.luxury.prices;

      let replyText = `🏨 ROOM DETAILS
    
    ━━━━━━━━━━━━━━
    🔹 STANDARD ROOM
    Capacity: 4 persons
    Normal: ₹${standard.normal}
    Mid: ₹${standard.mid}
    Busy: ₹${standard.busy}
    
    🔹 LUXURY ROOM
    Capacity: 3 persons
    Normal: ₹${luxury.normal}
    Mid: ₹${luxury.mid}
    Busy: ₹${luxury.busy}
    ━━━━━━━━━━━━━━
    `;

      // If people & dates exist → show calculation
      if (bookingSession.people && bookingSession.dateDetails) {

        const standardRooms = Math.ceil(bookingSession.people / 4);
        const luxuryRooms = Math.ceil(bookingSession.people / 3);

        const standardResult = calculateRoomTotal(
          bookingSession.dateDetails,
          "Standard",
          standardRooms,
          WEBSITE_JSON.rooms
        );

        const luxuryResult = calculateRoomTotal(
          bookingSession.dateDetails,
          "Luxury",
          luxuryRooms,
          WEBSITE_JSON.rooms
        );

        replyText += `
    
    📊 CALCULATION FOR ${bookingSession.people} GUESTS
    ━━━━━━━━━━━━━━
    
    Standard Rooms Needed: ${standardRooms}
    Total: ₹${standardResult?.total || 0}
    
    Luxury Rooms Needed: ${luxuryRooms}
    Total: ₹${luxuryResult?.total || 0}
    ━━━━━━━━━━━━━━
    `;
      }

      replyText += `
    Type:
    • Select Standard
    • Select Luxury
    • Or provide dates & members for calculation
    `;

      return send({
        type: "text",
        reply: replyText
      });
    }


    function wantsAllDetails(message) {
      return (
        message.includes("all details") ||
        message.includes("full details") ||
        message.includes("booking details") ||
        message.includes("summary")
      );
    }

    // ===============================
    // 📋 SHOW ALL DETAILS (ONLY WHEN USER ASKS)
    // ===============================
    if (wantsAllDetails(message)) {
      return send({
        type: "text",
        reply: `📋 Booking Details So Far

📦 Package:
${bookingSession.packageSelected || "Not selected"}

👥 Members:
${bookingSession.people || "Not mentioned"}

⏳ Duration:
${bookingSession.duration || "Not mentioned"}

📅 Dates:
${bookingSession.dates || "Not mentioned"}

🏨 Room:
${bookingSession.roomType || "Not selected"}

🚕 Cab:
${flow.selectedCab || "Not selected"}

🏞 Sightseeing:
${flow.selectedSightseeing || "Not selected"}

💰 Prices:
Package: ${bookingSession.packagePrice ? `₹${bookingSession.packagePrice}` : "Pending"}
Room: ${bookingSession.roomPrice ? `₹${bookingSession.roomPrice}` : "Pending"}
Cab: ${flow.selectedCabPrice ? `₹${flow.selectedCabPrice}` : "Pending"}
Sightseeing: ${flow.selectedSightseeingPrice ? `₹${flow.selectedSightseeingPrice}` : "Pending"}

Type:
• Final confirm
• Or ask for missing details`
      });
    }

    if (
      message === "hi" ||
      message === "hello" ||
      message === "hey" ||
      message === "hii"
    ) {
      return send({
        type: "text",
        reply:
          `Hello 👋 Welcome to OotyGo! How can I help you today?
    
    Please choose an option:
    
    1️⃣ Package details
    2️⃣ Room pricing
    3️⃣ Cab pricing
    4️⃣ Trip plan
    
    
    Type the number to continue.`
      });
    }

    // ✅ SAFE FLOW BLOCKER
    const allowedSteps = [
      "idle",
      "waitingDuration",
      "waitingMembers",
      "waitingDates",
      "waitingPickup",
      "waitingVehicle",
      "waitingRoomType",
      "waitingRoomCount",
      "waitingAddonCampfire",
      "waitingAddonBBQ",
      "showSummary",
      "finalConfirm"
    ];
    if (!allowedSteps.includes(flow.step)) {

      return send({
        type: "text",
        reply: "Please complete the current booking step."
      });

    }

    // CAB PRICE HANDLER
    if (
      message.includes("Cab pricing")

    ) {

      let cabData = WEBSITE_JSON.cab_local_sightseeing;
      let reply = "🚕 CAB PRICING (Local Sightseeing)\n\n";

      for (let cab in cabData) {
        reply += `${cab} (${cabData[cab].type})\n`;

        let places = cabData[cab].prices;
        for (let place in places) {
          reply += `${place}: ₹${places[place]}\n`;
        }

        reply += "\n";
      }

      return send({
        type: "text",
        reply
      });

    }

    // ✅ FAQ CHECK AFTER BOOKING LOGIC
    const faqAnswer = checkFAQMatch(message, WEBSITE_JSON);

    if (faqAnswer) {
      return send({
        type: "text",
        reply: faqAnswer
      });
    }

    // const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return send({
        type: "text",
        reply: "❌ AI service not configured."
      });
    }



    // 🌐 Load website data.json for AI
    const DATA_URL = "https://ootymessagebot.netlify.app/data.json";


    async function getWebsiteData() {
      try {
        const res = await fetch(DATA_URL);
        WEBSITE_JSON = await res.json();   // ✅ store globally

        return `
        Detected Day Type From User: ${detectedDayType || "Not detected"}

    Business: ${WEBSITE_JSON.business}
    
    DATE BREAKDOWN:
    ${bookingSession.dateDetails
            ? bookingSession.dateDetails
              .map(d => `${d.date} → ${d.dayType.toUpperCase()}`)
              .join("\n")
            : "No dates selected"}
    

    DAY TYPES:
    Normal: ${WEBSITE_JSON.day_types.normal}
    Mid: ${WEBSITE_JSON.day_types.mid}
    Busy: ${WEBSITE_JSON.day_types.busy}
    
    PACKAGE INCLUDES:
    ${WEBSITE_JSON.included_messages.package.includes.join(", ")}
    
    PACKAGE EXCLUDES:
    ${WEBSITE_JSON.included_messages.package.excludes.join(", ")}
    
    PACKAGE ADD-ONS:
    ${WEBSITE_JSON.included_messages.package.addons.join(", ")}
    
    CAB SERVICE INCLUDES:
    ${WEBSITE_JSON.included_messages.cab.includes.join(", ")}
    
    CAB PICKUP & DROP:
    ${WEBSITE_JSON.included_messages.cab.pickup_drop.join(", ")}
    
    SIGHTSEEING PLACES:
    ${WEBSITE_JSON.included_messages.sightseeing.places.join(", ")}
    
    COLLABORATION BENEFITS:
    ${WEBSITE_JSON.included_messages.collab.benefits.join(", ")}
    
    ROOM PRICES:
    Standard Room – Normal ₹${WEBSITE_JSON.rooms.standard.prices.normal}, Mid ₹${WEBSITE_JSON.rooms.standard.prices.mid}, Busy ₹${WEBSITE_JSON.rooms.standard.prices.busy}
    Luxury Room – Normal ₹${WEBSITE_JSON.rooms.luxury.prices.normal}, Mid ₹${WEBSITE_JSON.rooms.luxury.prices.mid}, Busy ₹${WEBSITE_JSON.rooms.luxury.prices.busy}
    
    BIKE RENT:
    ₹${WEBSITE_JSON.bike_rent.price_per_day} per day
    
    BBQ & GRILL:
    BBQ ₹${WEBSITE_JSON.bbq_grill.bbq_per_kg} per kg
    Grill ₹${WEBSITE_JSON.bbq_grill.grill_per_kg} per kg
    Minimum order ${WEBSITE_JSON.bbq_grill.minimum_order_kg} kg
   
    `;
      } catch (error) {
        console.error("❌ Failed to load data.json:", error);
        return "";
      }
    }




    const websiteText = await getWebsiteData();


    const SYSTEM_PROMPT = `
You are the official chatbot for OotyGo.

You MUST answer ONLY using the website data below.
Never use outside knowledge.
Never guess.

-----------------------
WEBSITE DATA
-----------------------
${websiteText}

-----------------------
RULES
-----------------------
✔ Answer clearly and briefly.
✔ Under 80 words.
✔ If Detected Day Type exists, use it for pricing.
✔ Saturday and Sunday are MID days.
✔ Weekdays are NORMAL days.
✔ School holidays and long holidays are BUSY days.
✔ If answer is not found, reply exactly:
"Please Give the correct information."
✔ Never use emojis or markdown.
✔ Use DATE BREAKDOWN to determine Normal and Mid pricing correctly for each day.
`;



    const aiResponse = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://localhost",
          "X-Title": "OotyGo Chatbot"
        },
        body: JSON.stringify({
          model: "openai/gpt-4o-mini",
          temperature: 0.1,      // 🔒 makes answers stable
          top_p: 0.9,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: message }
          ],
          max_tokens: 120
        })
      }
    );

    const aiData = await aiResponse.json();
    console.log("🤖 OPENROUTER RAW:", JSON.stringify(aiData));
    let aiText = aiData?.choices?.[0]?.message?.content;


    if (!aiText) {
      return send({
        type: "text",
        reply: "Please ask about package, room, cab or trip details."
      });
    }

    // �� Extra safety: trim very long replies

    aiText = aiText
      .replace(/<s>/gi, "")
      .replace(/<\/s>/gi, "")
      .replace(/\[assistant\]/gi, "")
      .trim();

    aiText = aiText.substring(0, 350);

    return send({
      type: "text",
      reply: aiText
    });

  } catch (error) {
    console.error("❌ LAMBDA ERROR:", error);

    return send(
      {
        type: "text",
        reply: "Server error. Please try again later."
      },
      500
    );
  }
}
