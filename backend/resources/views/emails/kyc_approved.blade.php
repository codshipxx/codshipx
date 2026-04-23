<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 30px auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
  .header { background: #15803d; padding: 30px 40px; text-align: center; }
  .header h1 { color: #fff; margin: 0; font-size: 26px; }
  .body { padding: 35px 40px; color: #333; line-height: 1.7; }
  .body h2 { color: #15803d; }
  .success-box { background: #dcfce7; border: 1px solid #86efac; border-radius: 8px; padding: 16px 20px; margin: 20px 0; color: #166534; font-weight: bold; }
  .footer { background: #f9fafb; padding: 20px 40px; text-align: center; color: #888; font-size: 13px; border-top: 1px solid #e5e7eb; }
</style>
</head>
<body>
<div class="container">
  <div class="header"><h1>✅ KYC Approved!</h1></div>
  <div class="body">
    <h2>Congratulations, {{ $user->name }}!</h2>
    <div class="success-box">Your KYC verification has been approved by our team.</div>
    <p>You are now a <strong>Verified Seller</strong> on DeliverLK. Your account now has full access to all platform features.</p>
    <p>Your <strong>Verified</strong> badge is now active on your profile and the public seller directory.</p>
    <p>Benefits unlocked:</p>
    <ul>
      <li>Create unlimited orders (subject to credit balance)</li>
      <li>Listed in the Verified Seller Directory</li>
      <li>Eligible for badge upgrades (Trusted → Top Seller → Elite)</li>
    </ul>
    <p>Thank you for completing your verification!<br><strong>DeliverLK Team</strong></p>
  </div>
  <div class="footer">DeliverLK · COD Logistics Platform · Sri Lanka</div>
</div>
</body>
</html>
