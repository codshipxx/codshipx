<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 30px auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
  .header { background: #1e40af; padding: 30px 40px; text-align: center; }
  .header h1 { color: #fff; margin: 0; font-size: 26px; }
  .body { padding: 35px 40px; color: #333; line-height: 1.7; }
  .body h2 { color: #1e40af; }
  .badge { display: inline-block; background: #dbeafe; color: #1e40af; padding: 6px 16px; border-radius: 20px; font-weight: bold; }
  .footer { background: #f9fafb; padding: 20px 40px; text-align: center; color: #888; font-size: 13px; border-top: 1px solid #e5e7eb; }
</style>
</head>
<body>
<div class="container">
  <div class="header"><h1>🚀 Welcome to DeliverLK!</h1></div>
  <div class="body">
    <h2>Hi {{ $user->name }},</h2>
    <p>Your account has been successfully created on <strong>DeliverLK</strong> — Sri Lanka's COD logistics platform.</p>
    <p>You've received <strong>{{ $user->free_credits ?? 5 }} free credits</strong> to get started. Each credit allows you to create one order.</p>
    <p><span class="badge">Your mobile: {{ $user->mobile }}</span></p>
    <p>Here's what you can do next:</p>
    <ul>
      <li>Complete your <strong>KYC verification</strong> to unlock full access</li>
      <li>Create your first <strong>COD order</strong></li>
      <li>Track deliveries in real-time</li>
    </ul>
    <p>If you have any questions, reply to this email anytime.</p>
    <p>Welcome aboard! 🎉<br><strong>DeliverLK Team</strong></p>
  </div>
  <div class="footer">DeliverLK · COD Logistics Platform · Sri Lanka<br>This is an automated email, please do not reply.</div>
</div>
</body>
</html>
