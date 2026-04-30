<?php
include 'config.php';
header('Content-Type: application/json');

$data = json_decode(file_get_contents("php://input"), true);
$email = $data['email'];
$code = $data['code'];
$new_password = $data['new_password'];

if (empty($email) || empty($code) || empty($new_password)) {
    echo json_encode(['success' => false, 'message' => 'All fields are required']);
    exit;
}

// Find user by email
$user_query = "SELECT id, full_name FROM users WHERE email = ?";
$stmt = $conn->prepare($user_query);
$stmt->bind_param("s", $email);
$stmt->execute();
$user = $stmt->get_result()->fetch_assoc();

if (!$user) {
    echo json_encode(['success' => false, 'message' => 'Email not found']);
    exit;
}

// Check if there's an approved reset request with this code
$request_query = "SELECT id, reset_token, status, expires_at 
                  FROM password_reset_requests 
                  WHERE user_id = ? AND reset_token = ?";
$stmt = $conn->prepare($request_query);
$stmt->bind_param("is", $user['id'], $code);
$stmt->execute();
$request = $stmt->get_result()->fetch_assoc();

if (!$request) {
    echo json_encode(['success' => false, 'message' => 'Invalid reset code']);
    exit;
}

if ($request['status'] === 'denied') {
    echo json_encode(['success' => false, 'message' => 'This reset request was denied by your advisor']);
    exit;
}

if ($request['status'] !== 'approved') {
    echo json_encode(['success' => false, 'message' => 'Reset code not approved yet']);
    exit;
}

// Check if code is expired (24 hours)
if (strtotime($request['expires_at']) < time()) {
    // Mark as expired
    $expire_query = "UPDATE password_reset_requests SET status = 'expired' WHERE id = ?";
    $stmt = $conn->prepare($expire_query);
    $stmt->bind_param("i", $request['id']);
    $stmt->execute();
    
    echo json_encode(['success' => false, 'message' => 'Reset code has expired. Please request a new one.']);
    exit;
}

// Hash new password
$hashed_password = password_hash($new_password, PASSWORD_DEFAULT);

// Update user password
$update_query = "UPDATE users SET password = ? WHERE id = ?";
$stmt = $conn->prepare($update_query);
$stmt->bind_param("si", $hashed_password, $user['id']);
$stmt->execute();

// Mark request as USED
$mark_used = "UPDATE password_reset_requests SET status = 'used' WHERE id = ?";
$stmt = $conn->prepare($mark_used);
$stmt->bind_param("i", $request['id']);
$stmt->execute();

echo json_encode(['success' => true, 'message' => 'Password reset successful! You can now login.']);
?>