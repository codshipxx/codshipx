<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 30px auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
  .header { background: #b91c1c; padding: 30px 40px; text-align: center; }
  .header h1 { color: #fff; margin: 0; font-size: 26px; }
  .body { padding: 35px 40px; color: #333; line-height: 1.7; }
  .body h2 { color: #b91c1c; }
  .reason-box { background: #fee2e2; border: 1px solid #fca5a5; border-radius: 8px; padding: 16px 20px; margin: 20px 0; color: #7f1d1d; }
  .footer { background: #f9fafb; padding: 20px 40px; text-align: center; color: #888; font-size: 13px; border-top: 1px solid #e5e7eb; }
</style>
</head>
<body>
<div class="container">
  <div class="header"><h1>KYC Verification Update</h1></div>
  <div class="body">
    <h2>Hi {{ $user->name }},</h2>
    <p>We've reviewed your KYC documents and unfortunately we were unable to approve them at this time.</p>
    <p><strong>Reason:</strong></p>
    <div class="reason-box">{{ $reason }}</div>
    <p>You can re-submit your KYC documents from your dashboard after addressing the issue above.</p>
    <p>If you believe this is an error or need help, please contact our support team by replying to this email.</p>
    <p>Thank you for your understanding.<br><strong>DeliverLK Team</strong></p>
  </div>
  <div class="footer">DeliverLK · COD Logistics Platform · Sri Lanka</div>
</div>
</body>
</html>
