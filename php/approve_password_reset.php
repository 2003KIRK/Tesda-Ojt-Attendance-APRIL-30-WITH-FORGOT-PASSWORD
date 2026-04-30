<?php
include 'config.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$advisor_id = $_SESSION['user_id'];
$data = json_decode(file_get_contents("php://input"), true);
$request_id = $data['request_id'];
$action = $data['action'];

// Verify request exists and belongs to advisor's student
$verify_query = "SELECT pr.*, u.full_name, u.email, u.advisor 
                 FROM password_reset_requests pr
                 JOIN users u ON pr.user_id = u.id
                 WHERE pr.id = ?";
$stmt = $conn->prepare($verify_query);
$stmt->bind_param("i", $request_id);
$stmt->execute();
$request = $stmt->get_result()->fetch_assoc();

if (!$request) {
    echo json_encode(['success' => false, 'message' => 'Request not found']);
    exit;
}

// Verify advisor matches
$advisor_check = "SELECT id FROM advisors WHERE full_name = ? AND id = ?";
$stmt = $conn->prepare($advisor_check);
$stmt->bind_param("si", $request['advisor'], $advisor_id);
$stmt->execute();
$is_authorized = $stmt->get_result()->num_rows > 0;

if (!$is_authorized) {
    echo json_encode(['success' => false, 'message' => 'You are not authorized']);
    exit;
}

if ($action === 'generate') {
    // Generate a 6-digit code
    $reset_code = sprintf("%06d", mt_rand(1, 999999));
    $expires_at = date('Y-m-d H:i:s', strtotime('+24 hours'));
    
    // Update request with the code
    $update_query = "UPDATE password_reset_requests 
                     SET reset_token = ?, status = 'approved', expires_at = ?, approved_at = NOW(), approved_by = ? 
                     WHERE id = ?";
    $stmt = $conn->prepare($update_query);
    $stmt->bind_param("ssii", $reset_code, $expires_at, $advisor_id, $request_id);
    $stmt->execute();
    
    echo json_encode([
        'success' => true, 
        'action' => 'generate',
        'message' => 'Reset code generated!',
        'reset_code' => $reset_code,
        'student_name' => $request['full_name'],
        'student_email' => $request['email']
    ]);
} else if ($action === 'deny') {
    // Deny request
    $update_query = "UPDATE password_reset_requests SET status = 'denied', approved_at = NOW(), approved_by = ? WHERE id = ?";
    $stmt = $conn->prepare($update_query);
    $stmt->bind_param("ii", $advisor_id, $request_id);
    $stmt->execute();
    
    echo json_encode(['success' => true, 'action' => 'deny', 'message' => 'Reset request denied']);
} else {
    echo json_encode(['success' => false, 'message' => 'Invalid action']);
}
?>