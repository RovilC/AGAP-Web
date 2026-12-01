AGAP Web — clickable prototype for the Office of Agriculture, Camarines Norte
=============================================================================

HOW TO OPEN
1. Unzip the folder (keep all files together).
2. Double-click index.html. It opens in any modern browser (Chrome, Edge, Firefox, Safari).
   No internet connection or server is needed.

SIGN-IN (admin only — the form is already filled in while the demo password is unchanged)
- Username: admin   (or phone number 0917 123 4501)
- Password: agap2026demo
- Members can't sign in here. Entering a member's phone number shows a message telling
  them to use the AGAP mobile app.
- Five wrong passwords in a row lock sign-in for 1 minute (refreshing the page doesn't skip it).
- Forgot password: enter the username or phone number, then the 6-digit SMS code (the demo
  shows the code on screen) and a new password.
- You're signed out automatically after 15 minutes without activity.

WHAT'S IN IT
- Look: navy sidebar grouped into Monitoring, Records and Administration, light-blue pages,
  white cards with coloured status stripes (green ON, red OFF, blue running).
- Dashboard: Batches running (blue), batches done and kilograms of fish dried this month,
  active members, a Device status donut (Running / ON · idle / OFF with percentages and a
  legend), Batches per week for the last 5 Monday–Sunday weeks (the same weeks as weekly reports), the Fish types dried donut with percentages,
  and recent batches with their batch numbers.
- Devices: count tiles (Total, ON, OFF, Running a batch), a colour legend, search, filters,
  card and table views, and a detail panel per device.
- Batch Monitoring: live cards for every batch drying now (batch no., operator, progress,
  weight, temperature, humidity, time left), a "needs attention" alert, and batches
  finished today.
- Reports:
  · Batch history tab: every batch with its batch number and operator; filter, sort,
    and export the list as CSV.
  · Generate report tab: Weekly, Monthly, Yearly or Custom range; filters for samahan,
    device, operator, fish type and power; choose PDF or CSV. Reports include total kilograms
    dried, kilograms dried per fish type (with a total row), operators, associations and the
    full batch list. PDF files are created directly in the browser.
- Fish types: add, rename, archive or delete fish types (up to 8). Each type keeps its own
  colour. New types appear in every filter, chart and report.
- Members: add, edit, disable/enable, reset password (sent by SMS) and delete members.
  Each new member gets a unique temporary password. A member who is running a batch can't
  be deleted until it finishes.
- My profile: the admin can change their name, username, phone number and password.

DUMMY DATA
- 131 batches from Oct 1 to Nov 23, 2026 (the demo's "today"), 16 devices, 16 members.
  Reports that start before Oct 1 say that earlier dates have no data.
- Associations are named after real coastal barangays of Camarines Norte:
  Colasi, Caringo and Pambuhan (Mercedes), Bagasbas (Daet), Calangcawan Sur (Vinzons).
  The associations, people and phone numbers are made up for the demo.
- Original design batches B-1039 to B-1048 are kept.
- Changes you make (fish types, members, profile) last until the browser tab is closed.

FILES
index.html · css/styles.css · js/app.js (screens and logic) · js/data.js (dummy data)
· js/pdf.js (PDF report writer)
Chart details also show on tap (phones) and on keyboard focus.
· js/icons.js (icons) · assets/logo.png, assets/favicon.png (your logo) · assets/fonts (Inter)
