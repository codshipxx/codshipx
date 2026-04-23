<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 30px auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
  .header { background: #7c3aed; padding: 30px 40px; text-align: center; }
  .header h1 { color: #fff; margin: 0; font-size: 26px; }
  .body { padding: 35px 40px; color: #333; line-height: 1.7; }
  .body h2 { color: #7c3aed; }
  .credit-box { background: #ede9fe; border: 1px solid #c4b5fd; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center; }
  .credit-box .amount { font-size: 36px; font-weight: bold; color: #7c3aed; }
  .credit-box .label { color: #6d28d9; font-size: 14px; }
  .balance { font-size: 18px; color: #4c1d95; font-weight: bold; margin-top: 10px; }
  .footer { background: #f9fafb; padding: 20px 40px; text-align: center; color: #888; font-size: 13px; border-top: 1px solid #e5e7eb; }
</style>
</head>
<body>
<div class="container">
  <div class="header"><h1>💳 Credits Added!</h1></div>
  <div class="body">
    <h2>Hi {{ $user->name }},</h2>
    <p>Good news! Free credits have been added to your DeliverLK account by the admin.</p>
    <div class="credit-box">
      <div class="amount">+{{ $amount }}</div>
      <div class="label">Credits Added</div>
      <div class="balance">New Balance: {{ $newBalance }} credits</div>
    </div>
    <p>Each credit allows you to create <strong>1 COD order</strong>. Start creating orders from your seller dashboard now.</p>
    <p>Happy selling! 🛒<br><strong>DeliverLK Team</strong></p>
  </div>
  <div class="footer">DeliverLK · COD Logistics Platform · Sri Lanka</div>
</div>
</body>
</html>
