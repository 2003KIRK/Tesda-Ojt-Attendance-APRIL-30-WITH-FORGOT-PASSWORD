<?php
include 'config.php';
header('Content-Type: application/json');

$data = json_decode(file_get_contents("php://input"), true);
$email = $data['email'];

if (empty($email)) {
    echo json_encode(['success' => false, 'message' => 'Email is required']);
    exit;
}

// First, check if email exists in users table (student)
$student_query = "SELECT u.id, u.full_name, u.advisor, 'student' as user_type 
                  FROM users u 
                  WHERE u.email = ?";
$stmt = $conn->prepare($student_query);
$stmt->bind_param("s", $email);
$stmt->execute();
$student_result = $stmt->get_result();
$user = $student_result->fetch_assoc();

if (!$user) {
    echo json_encode(['success' => false, 'message' => 'Email not found in our records']);
    exit;
}

// Generate unique reset key
$reset_key = bin2hex(random_bytes(32));
$expires_at = date('Y-m-d H:i:s', strtotime('+24 hours'));

// Save reset request
$insert_query = "INSERT INTO password_reset_requests (user_id, user_type, reset_key, expires_at, status) 
                 VALUES (?, ?, ?, ?, 'pending')";
$stmt = $conn->prepare($insert_query);
$stmt->bind_param("isss", $user['id'], $user['user_type'], $reset_key, $expires_at);
$stmt->execute();
$request_id = $conn->insert_id;

// Get advisor ID from advisor name
$advisor_query = "SELECT id FROM advisors WHERE full_name = ?";
$stmt = $conn->prepare($advisor_query);
$stmt->bind_param("s", $user['advisor']);
$stmt->execute();
$advisor_result = $stmt->get_result();
$advisor = $advisor_result->fetch_assoc();

if ($advisor) {
    // Create notification for the advisor
    $notif_query = "INSERT INTO notification_logs (recipient_id, recipient_type, type, message, request_id) 
                    VALUES (?, 'advisor', 'password_reset', ?, ?)";
    $message = $user['full_name'] . " requested a password reset";
    $stmt = $conn->prepare($notif_query);
    $stmt->bind_param("isi", $advisor['id'], $message, $request_id);
    $stmt->execute();
}

echo json_encode([
    'success' => true, 
    'message' => 'Reset request submitted. Your advisor has been notified.',
    'request_id' => $request_id
]);
?>