// Turning an RSVP request into a guest record. Shared by the portal's Approvals
// (api/admin/guests.js) and the public RSVP, which confirms people who aren't on
// the guest list straight away (api/rsvp.js).
const { newId } = require("./blob-store");
const Fields = require("../assets/js/guest-fields.js");
const Match = require("../assets/js/guest-match.js");

// People in a request: what they entered, or more when the name says so
// ("Mr and Mrs X", "X & Wife" = 2).
function requestParty(reqRec) {
  const implied = Match.impliedPartySize(((reqRec.firstName || "") + " " + (reqRec.lastName || "")).trim()) || 0;
  return Math.max(1, Number(reqRec.guests) || 1, implied);
}

function applyRequestToGuest(guest, reqRec, now) {
  const party = requestParty(reqRec);
  // approving a request for N people admits N, even if the invitation allowed fewer
  if (reqRec.attend === "attending" && party > (Number(guest.invitedCount) || 1) + (guest.plusOneAllowed ? 1 : 0)) {
    guest.invitedCount = party;
    if (party === 2 && (guest.invitationType || "individual") === "individual") guest.invitationType = "couple";
    if (party > 2) guest.invitationType = "family";
  }
  const cap = (Number(guest.invitedCount) || 1) + (guest.plusOneAllowed ? 1 : 0);
  guest.rsvpStatus = reqRec.attend;
  guest.attendingCount = reqRec.attend === "attending" ? Math.max(1, Math.min(party, cap)) : 0;
  if (reqRec.plusOneName) guest.plusOneName = reqRec.plusOneName;
  if (reqRec.message) {
    guest.rsvpMessage = reqRec.message;
    guest.notes = (guest.notes ? guest.notes + " | " : "") + "RSVP message: " + reqRec.message;
  }
  if (reqRec.phone && !guest.phone) guest.phone = reqRec.phone;
  if (reqRec.email && !guest.email) guest.email = reqRec.email;
  if (reqRec.gender) guest.gender = reqRec.gender;
  guest.rsvpChannel = reqRec.channel || "web";
  guest.rsvpAt = reqRec.updatedAt || reqRec.createdAt || now;
}

// A new invitation made from a request (the reply itself is then applied to it).
function newGuestFromRequest(reqRec, invitedFor, notes, now) {
  const party = requestParty(reqRec);
  const guest = {
    id: newId("guest"),
    firstName: reqRec.firstName || "",
    lastName: reqRec.lastName || "",
    phone: reqRec.phone || "",
    email: "",
    invitationType: party > 2 ? "family" : party === 2 ? "couple" : "individual",
    familyName: "",
    invitedFor: Fields.normCategory(invitedFor),
    gender: reqRec.gender || "",
    invitedCount: party,
    plusOneAllowed: false,
    rsvpStatus: "pending",
    attendingCount: 0,
    plusOneName: "",
    notes: notes,
    checkedIn: false,
    checkInTime: null,
    checkInMethod: "",
    createdAt: now,
    rsvpAt: null,
  };
  applyRequestToGuest(guest, reqRec, now);
  return guest;
}

module.exports = { requestParty, applyRequestToGuest, newGuestFromRequest };
