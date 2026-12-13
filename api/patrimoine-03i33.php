<?php
declare(strict_types=1);

use CourtierDuCoin\ResourceMail as Mail;
use CourtierDuCoin\Resources as Resources;
use CourtierDuCoin\Resources\RequestError;
use PHPMailer\PHPMailer\PHPMailer;

require __DIR__.'/resource-request-lib.php';

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store, private, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
ini_set('display_errors', '0');

const ORIGIN = 'https://www.courtierducoin.ca';
const GUIDE = 'cdc-03i33-guide';
const EVALUATION = 'cdc-03i33-evaluation';
const REGION = 'patrimoine';

function routes(): array {
    $pages = ['fr' => ORIGIN.'/03i33/', 'en' => ORIGIN.'/en/03i33/'];
    $base = ['sector' => REGION, 'region' => 'Courtier du Coin', 'delivery' => 'email', 'pages' => $pages];
    return [GUIDE => $base + ['code' => '03I33-GUIDE', 'kind' => 'plex_guide', 'label' => 'Guide du vendeur de plex',
        'phone_required' => true, 'pdf' => ['fr' => ['filename' => 'guide-vendeur-plex.pdf', 'private_filename' => 'guide-vendeur-plex-site.pdf', 'sha256' => '02df0b2fcea069fdca5d6a8c1654b4b8d64bcf4844fc24dce97cbaa4d3ac0612'],
                                         'en' => ['filename' => 'plex-sellers-guide.pdf', 'private_filename' => 'plex-sellers-guide-ouverture.pdf', 'sha256' => '46d7f7a3e7d5bde6163eac8861bdd54c20be84c0e26fa3ce5cc3bd0973981179']]],
        EVALUATION => $base + ['code' => '03I33-EVAL', 'kind' => 'evaluation', 'label' => 'Demande d’évaluation']];
}

function details(array $post, string $key, int $limit): string {
    $value = $post[$key] ?? '';
    if (!is_string($value) || strlen($value) > $limit || !preg_match('//u', $value)) {
        throw new RequestError('INVALID_INPUT', 422);
    }
    return trim(preg_replace('/[\x00-\x1f\x7f]+/u', ' ', $value));
}

function evaluation(array $post, array $route): array {
    $language = Resources\value($post, 'langue', 20);
    $fr = $language === 'Français';
    if ((!$fr && $language !== 'English') || Resources\value($post, 'region', 80) !== REGION
        || Resources\value($post, 'site_web', 200) !== '') {
        throw new RequestError('INVALID_SOURCE', 422);
    }
    $first = Resources\value($post, 'prenom', 120);
    $last = Resources\value($post, 'nom', 120);
    $email = strtolower(Resources\value($post, 'courriel', 254));
    $phone = Resources\value($post, 'telephone', 30);
    $uuid = Resources\value($post, 'submission_id', 64);
    $type = Resources\value($post, 'property_type', 64);
    $city = details($post, 'municipality', 160);
    $street = details($post, 'adresse', 250);
    $preference = Resources\value($post, 'contact_pref', 20);
    $timeline = Resources\value($post, 'timeline', 40);
    $types = ['duplex' => 'Duplex', 'triplex' => 'Triplex', 'plex-4-8' => 'Plex de 4 à 8 logements',
        'locatif' => 'Autre immeuble à revenus', 'commercial' => 'Petit immeuble commercial', 'mixte' => 'Immeuble mixte'];
    $preferences = ['' => '', 'phone' => 'Appel', 'sms' => 'SMS', 'email' => 'Courriel'];
    $timelines = ['' => '', 'information' => 'Information', '0-3' => '0 à 3 mois', '3-6' => '3 à 6 mois',
        '6-12' => '6 à 12 mois', 'a-confirmer' => 'À confirmer'];
    if ($first === '' || $last === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $city === '' || $street === ''
        || !array_key_exists($type, $types) || !array_key_exists($preference, $preferences) || !array_key_exists($timeline, $timelines)
        || !preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iD', $uuid)) {
        throw new RequestError('REQUIRED_FIELDS', 422);
    }
    $digitCount = strlen(preg_replace('/\D/', '', $phone));
    if (($phone === '' && in_array($preference, ['phone', 'sms'], true)) || ($phone !== '' &&
        (!preg_match('/^\+?[0-9(). -]+(?:\s*(?:ext\.?|x|poste)\s*[0-9]{1,6})?$/iD', $phone) || $digitCount < 7 || $digitCount > 21))) {
        throw new RequestError('INVALID_PHONE', 422);
    }
    if (Resources\value($post, 'consent_request', 8) !== 'oui') throw new RequestError('CONSENT_REQUIRED', 422);
    $context = ['Type d’immeuble' => $types[$type], 'Municipalité ou quartier' => $city, 'Adresse' => $street,
        'Échéancier' => $timelines[$timeline], 'Contact préféré' => $preferences[$preference],
        'Meilleur moment' => details($post, 'moment', 150), 'Message' => details($post, 'message', 1600)];
    foreach (['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as $key) {
        $value = details($post, $key, 160);
        if ($value !== '' && preg_match('~^[\p{L}\p{N} ._/+:-]+$~uD', $value)) $context[$key] = $value;
    }
    return ['source' => EVALUATION, 'route' => $route, 'lang' => $fr ? 'fr' : 'en', 'langue' => $language,
        'prenom' => $first, 'nom' => $last, 'courriel' => $email, 'telephone' => $phone,
        'consent_marketing' => Resources\value($post, 'consent_marketing', 8) === 'oui', 'submission_id' => strtolower($uuid),
        'context' => array_filter($context, static fn(string $value): bool => $value !== '')];
}

function realDirectory(string $path): string {
    if (!is_dir($path) || is_link($path) || realpath($path) !== $path) throw new RequestError('STORAGE_UNAVAILABLE');
    return $path;
}

function guideBytes(string $path, array $part): string {
    $file = $path.'/'.($part['private_filename'] ?? $part['filename']);
    if (is_link($file) || realpath($file) !== $file || !is_file($file) || filesize($file) > 5000000) {
        throw new RequestError('RESOURCE_UNAVAILABLE');
    }
    $bytes = file_get_contents($file);
    if (!is_string($bytes) || !str_starts_with($bytes, '%PDF-') || !hash_equals($part['sha256'], hash('sha256', $bytes))) {
        throw new RequestError('RESOURCE_UNAVAILABLE');
    }
    return $bytes;
}

function readState(string $path): array {
    if (is_link($path)) throw new RequestError('STORAGE_UNAVAILABLE');
    $value = is_file($path) ? json_decode(file_get_contents($path), true, 32, JSON_THROW_ON_ERROR) : [];
    if (!is_array($value)) throw new RequestError('STORAGE_UNAVAILABLE');
    return $value;
}

function saveState(string $path, array $state): void {
    $tmp = $path.'.'.bin2hex(random_bytes(8)).'.tmp';
    $file = fopen($tmp, 'x');
    if (!$file) throw new RequestError('STORAGE_UNAVAILABLE');
    try {
        chmod($tmp, 0600);
        $json = json_encode($state, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        if (fwrite($file, $json) !== strlen($json) || !fflush($file) || (function_exists('fsync') && !fsync($file))) {
            throw new RequestError('STORAGE_UNAVAILABLE');
        }
    } finally {
        fclose($file);
    }
    if (!rename($tmp, $path)) throw new RequestError('STORAGE_UNAVAILABLE');
}

function connectBigin(array $context): Closure {
    $config = require __DIR__.'/bigin-config.php';
    foreach (['client_id','client_secret','refresh_token','accounts_url','api_url'] as $key) {
        if (empty($config[$key])) throw new RequestError('CRM_UNAVAILABLE');
    }
    $accounts = rtrim($config['accounts_url'], '/');
    $base = rtrim($config['api_url'], '/').'/bigin/v2';
    foreach ([$accounts, $base] as $url) {
        if (parse_url($url, PHP_URL_SCHEME) !== 'https') throw new RequestError('CRM_UNAVAILABLE');
    }
    $curl = static function(string $url, string $method, array $headers, ?string $data, bool $write, string $operation): array {
        $handle = curl_init($url);
        curl_setopt_array($handle, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_TIMEOUT => 20, CURLOPT_HTTPHEADER => $headers, CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2, CURLOPT_FOLLOWLOCATION => false]);
        if ($data !== null) curl_setopt($handle, CURLOPT_POSTFIELDS, $data);
        $bytes = curl_exec($handle);
        $status = curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        $error = curl_errno($handle);
        curl_close($handle);
        return Resources\crmResponse($bytes, $status, $error, $write, $operation);
    };
    $token = $curl($accounts.'/oauth/v2/token', 'POST', ['Content-Type: application/x-www-form-urlencoded'],
        http_build_query(['grant_type' => 'refresh_token', 'client_id' => $config['client_id'],
            'client_secret' => $config['client_secret'], 'refresh_token' => $config['refresh_token']]), false, 'AUTH');
    if (empty($token['access_token'])) throw new RequestError('CRM_UNAVAILABLE');
    $headers = ['Authorization: Zoho-oauthtoken '.$token['access_token'], 'Content-Type: application/json'];
    return static function(string $method, string $path, ?array $data) use ($curl, $base, $headers, $context): array {
        if ($method === 'POST' && $path === '/Pipelines' && $context) {
            foreach ($context as $name => $value) $data['data'][0]['Description'] .= "\n".$name.' : '.$value;
        }
        $write = $method !== 'GET';
        $module = str_starts_with($path, '/Contacts') ? 'CONTACT' : 'PIPELINE';
        return $curl($base.$path, $method, $headers, $data === null ? null : json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
            $write, $module.($write ? '_WRITE' : '_READ'));
    };
}

function evaluationEmail(array $lead, array $config): PHPMailer {
    $mail = new Mail\PlanMailer(true);
    $mail->isSMTP();
    $mail->Host = 'smtp.hostinger.com';
    $mail->Port = 465;
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
    $mail->SMTPAutoTLS = false;
    $mail->SMTPAuth = true;
    $mail->Username = 'pierre@courtierducoin.ca';
    $mail->Password = $config['password'];
    $mail->Timeout = 15;
    $mail->SMTPOptions = ['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'allow_self_signed' => false,
        'peer_name' => 'smtp.hostinger.com']];
    $mail->CharSet = PHPMailer::CHARSET_UTF8;
    $mail->Encoding = PHPMailer::ENCODING_BASE64;
    $mail->Hostname = 'courtierducoin.ca';
    $mail->setFrom('pierre@courtierducoin.ca', 'Courtier du Coin');
    $mail->Sender = 'pierre@courtierducoin.ca';
    $mail->addReplyTo('pierre@courtierducoin.ca');
    $mail->addAddress($lead['courriel']);
    $mail->isHTML(false);
    $english = $lead['lang'] === 'en';
    $mail->Subject = $english ? 'Your property evaluation request was received' : 'Votre demande d’évaluation a été reçue';
    $mail->Body = $english
        ? "Hello {$lead['prenom']},\n\nThank you for requesting an evaluation of your income property. I’ll contact you to discuss the property and the next steps.\n\nPierre Dalpé\nResidential and commercial real estate broker\nPierre Dalpe Inc.\nGroupe Sutton Performer inc.\n514-216-4013 | courtierducoin.ca"
        : "Bonjour {$lead['prenom']},\n\nMerci pour votre demande d’évaluation de votre immeuble à revenus. Je communiquerai avec vous pour discuter de l’immeuble et des prochaines étapes.\n\nPierre Dalpé\nCourtier immobilier résidentiel et commercial\nPierre Dalpe Inc.\nGroupe Sutton Performer inc.\n514-216-4013 | courtierducoin.ca";
    return $mail;
}

function sendPatrimoine(array $lead, string $pdf, string $directory): bool {
    $config = Mail\configuration($directory);
    $mail = $lead['source'] === EVALUATION ? evaluationEmail($lead, $config) : Mail\message($lead, $pdf, $config);
    unset($config);
    if ($lead['source'] === GUIDE) {
        $link = ORIGIN.'/ressources-patrimoine/'.$lead['route']['pdf'][$lead['lang']]['filename'];
        $mail->Body .= "\n\n".($lead['lang'] === 'en' ? 'Open the guide online' : 'Ouvrir le guide en ligne')."\n".$link;
    }
    return Mail\transmit($mail, new Mail\ReceiptSMTP());
}

$locks = [];
try {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') throw new RequestError('METHOD_NOT_ALLOWED', 405);
    if (!in_array($_SERVER['HTTPS'] ?? '', ['on', '1'], true) ||
        !in_array($_SERVER['HTTP_ORIGIN'] ?? '', [ORIGIN, 'https://courtierducoin.ca'], true)) {
        throw new RequestError('ORIGIN_REQUIRED', 403);
    }
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 32768 || count($_POST) > 45) throw new RequestError('REQUEST_TOO_LARGE', 413);
    $route = Resources\value($_POST, 'source_key', 80);
    $catalogue = routes();
    $lead = $route === EVALUATION ? evaluation($_POST, $catalogue[EVALUATION]) : Resources\validate($_POST, $catalogue);
    if ($route === GUIDE && $lead['lang'] === 'en') $lead['route']['mail_revision'] = 2;
    $private = realDirectory(dirname(__DIR__, 2).'/.resource-plans-20261125');
    $pdf = $route === GUIDE ? guideBytes(realDirectory($private.'/pdfs'), $lead['route']['pdf'][$lead['lang']]) : '';
    $store = realDirectory($private.'/state');
    $emailKey = 'email-'.hash('sha256', $lead['courriel']);
    $ipKey = 'ip-'.hash('sha256',(string)($_SERVER['REMOTE_ADDR'] ?? ''));
    foreach ([$emailKey, $ipKey] as $key) {
        $path = $store.'/'.$key.'.lock';
        if (is_link($path)) throw new RequestError('STORAGE_UNAVAILABLE');
        $handle = fopen($path, 'c');
        if (!$handle || !flock($handle, LOCK_EX | LOCK_NB)) throw new RequestError('REQUEST_BUSY', 429);
        chmod($path, 0600);
        $locks[] = $handle;
    }
    $scope = [$lead['courriel'], $lead['source'], $lead['lang']];
    if ($route === EVALUATION) $scope[] = $lead['submission_id'];
    $path = $store.'/request-'.hash('sha256', implode("\0", $scope)).'.json';
    $state = readState($path);
    $context = $lead['context'] ?? [];
    $contextSha = hash('sha256', json_encode($context, JSON_THROW_ON_ERROR));
    if ($state && !hash_equals($state['context_sha256'] ?? '', $contextSha)) {
        throw new RequestError('PENDING_REQUEST_CONFLICT', 409);
    }
    $save = static function(array $data) use ($path, $contextSha): void { saveState($path, $data + ['context_sha256' => $contextSha]); };
    foreach ([[$emailKey, 8], [$ipKey, 60]] as [$key, $max]) {
        if ($state && $key === $emailKey) continue;
        $ratePath = $store.'/rate-'.$key.'.json';
        $rate = array_values(array_filter(readState($ratePath), static fn($time) => is_int($time) && $time > time() - 3600));
        if (count($rate) >= $max) throw new RequestError('RATE_LIMITED', 429);
        $rate[] = time();
        saveState($ratePath, $rate);
    }
    // A confirmed English guide request can receive the revised PDF without reopening its CRM records.
    $revisedGuide = Resources\mailRevision($lead) !== null && ($state['contact'] ?? '') === 'CONFIRMED'
        && ($state['deal'] ?? '') === 'CONFIRMED';
    if (!$revisedGuide) Resources\prepareRetry($lead, $state, $save);
    if (!$revisedGuide && ($state['mail'] ?? '') === 'CONFIRMED') {
        echo json_encode(['ok' => true, 'delivery' => 'email']);
        return;
    }
    $directory = realDirectory($private.'/mail-v1');
    require $directory.'/mail-transport.php';
    $send = static fn(array $recipient, string $bytes): bool => sendPatrimoine($recipient, $bytes, $directory);
    if ($revisedGuide) {
        echo json_encode(Resources\finishRevisedMail($lead, $state, $save, $send, $pdf), JSON_THROW_ON_ERROR);
        return;
    }
    $pipeline = require $private.'/pipeline-target.php';
    $result = Resources\process($lead, $state, $save, connectBigin($context), $send, $pipeline, $pdf);
    echo json_encode($result, JSON_THROW_ON_ERROR);
} catch (RequestError $error) {
    if ($error instanceof Resources\CrmError && isset($state, $save)) {
        try { $save($state + ['last_error' => $error->diagnostic]); } catch (Throwable $ignored) {}
    }
    http_response_code($error->httpStatus);
    $english = ($_POST['langue'] ?? '') === 'English';
    $message = $english ? 'Your request could not be completed. Please try again or call Pierre at 514-216-4013.'
        : 'Votre demande n’a pas pu être transmise. Réessayez ou appelez Pierre au 514-216-4013.';
    if ($error->httpStatus === 422) {
        $message = $english ? 'Check the required fields and confirm your consent before sending.'
            : 'Vérifiez les champs obligatoires et confirmez votre consentement avant l’envoi.';
    }
    if ($error->httpStatus === 409) {
        $message = $english ? 'Your request needs verification. Please call Pierre at 514-216-4013.'
            : 'Votre demande nécessite une vérification. Appelez Pierre au 514-216-4013.';
    }
    echo json_encode(['ok' => false, 'message' => $message, 'code' => $error->getMessage()], JSON_UNESCAPED_UNICODE);
    error_log('CDC 03i33 request: '.$error->getMessage());
} catch (Throwable $error) {
    http_response_code(503);
    echo json_encode(['ok' => false]);
    error_log('CDC 03i33 request: INTERNAL_ERROR');
} finally {
    foreach (array_reverse($locks) as $handle) { flock($handle, LOCK_UN); fclose($handle); }
}
