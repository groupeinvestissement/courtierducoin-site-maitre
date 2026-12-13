<?php
declare(strict_types=1);

namespace CourtierDuCoin\Resources;

class RequestError extends \RuntimeException {
    public int $httpStatus;
    public function __construct(string $code, int $httpStatus = 503) { parent::__construct($code); $this->httpStatus = $httpStatus; }
}

final class CrmError extends RequestError {
    public bool $ambiguous;
    public array $diagnostic;
    public function __construct(bool $ambiguous, array $diagnostic) {
        parent::__construct(($diagnostic['operation'] ?? '')==='AUTH'?'CRM_AUTH_REJECTED':'CRM_API_REJECTED');
        $this->ambiguous=$ambiguous;
        $this->diagnostic=$diagnostic;
    }
}

function crmDiagnostic(array $response, ?int $http, string $operation): array {
    $row=$response['data'][0] ?? $response;
    $out=['operation'=>$operation,'recorded_at'=>gmdate('c')];
    if($http!==null)$out['http']=$http;
    foreach (['code'=>$row['code']??$row['error']??'HTTP_ERROR', 'api_name'=>$row['details']['api_name']??null,
              'expected_data_type'=>$row['details']['expected_data_type']??null] as $key=>$value) {
        if(is_string($value) && preg_match('/^[A-Za-z0-9_. -]{1,80}$/D',$value)) $out[$key]=$value;
    }
    return $out;
}

function crmResponse(string|false $raw, int $http, int $errno, bool $write, string $operation): array {
    $response=is_string($raw)?json_decode($raw,true):null;
    $response=is_array($response)?$response:[];
    if($raw===false || $errno || $http<200 || $http>=300) {
        $uncertain=$write && ($raw===false || $errno || $http===0 || $http>=500 || in_array($http,[408,425],true));
        throw new CrmError($uncertain,crmDiagnostic($response,$http,$operation));
    }
    if($http===204)return [];
    if(!is_string($raw) || !is_array(json_decode($raw,true))) throw new CrmError($write,crmDiagnostic([],$http,$operation));
    if(isset($response['error']) || (isset($response['code']) && $response['code']!=='SUCCESS' && !isset($response['data']))) {
        throw new CrmError(false,crmDiagnostic($response,$http,$operation));
    }
    $response['_cdc_transport']=['http'=>$http,'operation'=>$operation];
    return $response;
}

function prepareRetry(array $lead, array &$state, callable $save): void {
    if(!$state) {
        $state=['version'=>1,'fingerprint'=>fingerprint($lead),'id'=>$lead['submission_id'],'timestamp'=>gmdate('c'),'contact'=>'NEW','deal'=>'NEW','mail'=>'NEW'];
        $save($state);return;
    }
    $previous = (string)($state['fingerprint'] ?? '');
    if ($previous === fingerprint($lead)) return;
    if ($previous === legacyFingerprint($lead) && !empty($lead['nom'])) {
        // Preserve the CRM and mail phases of a request recorded before the name field existed.
        $state['fingerprint'] = fingerprint($lead);
        $save($state);
        return;
    }
    if(($state['contact']??null)!=='NEW' || ($state['deal']??null)!=='NEW' || ($state['mail']??null)!=='NEW') {
        throw new RequestError('PENDING_REQUEST_CONFLICT',409);
    }
    $state['fingerprint']=fingerprint($lead);
    $state['timestamp']=gmdate('c');
    $state['corrected_before_effects']=true;
    $save($state);
}

function value(array $post, string $key, int $max): string {
    $v = $post[$key] ?? '';
    if (!is_string($v) || strlen($v) > $max || preg_match('/[\x00-\x1F\x7F]/', $v)) throw new RequestError('INVALID_INPUT', 422);
    return trim($v);
}

function validate(array $post, array $catalogue): array {
    $source = value($post, 'source_key', 80);
    $route = $catalogue[$source] ?? null;
    if (!$route || value($post, 'site_web', 200) !== '') throw new RequestError('INVALID_SOURCE', 422);
    $language = value($post, 'langue', 20);
    if (!in_array($language, ['Français', 'English'], true)) throw new RequestError('INVALID_LANGUAGE', 422);
    $lang = $language === 'English' ? 'en' : 'fr';
    if (empty($route['pdf'][$lang])) throw new RequestError('INVALID_LANGUAGE', 422);
    if (value($post, 'region', 80) !== $route['sector']) throw new RequestError('INVALID_SECTOR', 422);
    $first = value($post, 'prenom', 120);
    $email = strtolower(value($post, 'courriel', 254));
    $phone = value($post, 'telephone', 30);
    $digits = preg_replace('/\D/', '', $phone);
    $validPhone = preg_match('/^\+?[0-9(). -]+(?:\s*(?:ext\.?|x|poste)\s*[0-9]{1,6})?$/i', $phone) && strlen((string)$digits) >= 7 && strlen((string)$digits) <= 21;
    if ($first === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || (($route['phone_required'] ?? true) && !$validPhone) || ($phone !== '' && !$validPhone)) throw new RequestError('REQUIRED_FIELDS', 422);
    $last = '';
    if (($route['last_name_required'] ?? false) === true) {
        $last = value($post, 'nom', 320);
        if (!preg_match('/\A.{1,80}\z/us', $last)) throw new RequestError('LAST_NAME_REQUIRED', 422);
    }
    if (value($post, 'consent_request', 8) !== 'oui') throw new RequestError('CONSENT_REQUIRED', 422);
    $id = value($post, 'submission_id', 64);
    if (!preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i', $id)) throw new RequestError('INVALID_REQUEST', 422);
    return ['source'=>$source, 'route'=>$route, 'lang'=>$lang, 'langue'=>$language, 'prenom'=>$first, 'nom'=>$last, 'courriel'=>$email, 'telephone'=>$phone,
        'consent_marketing'=>value($post, 'consent_marketing', 8)==='oui', 'submission_id'=>strtolower($id)];
}

function description(array $lead, string $marker, string $timestamp): string {
    return implode("\n", [
        'Source : Site web - Courtier du Coin', 'Ressource : '.$lead['route']['label'], 'Secteur : '.$lead['route']['region'],
        'Form ID : '.$lead['source'], 'Langue : '.$lead['langue'], 'URL : '.$lead['route']['pages'][$lead['lang']],
        'Projet : Vendre', 'Prénom fourni : '.$lead['prenom'],
        ...(!empty($lead['nom']) ? ['Nom fourni : '.$lead['nom']] : []), 'Courriel fourni : '.$lead['courriel'], 'Téléphone fourni : '.$lead['telephone'],
        'Consentement demande : Oui ('.$timestamp.')', 'Consentement marketing : '.($lead['consent_marketing']?'Oui':'Non').' ('.$timestamp.')', $marker,
    ]);
}

function successfulId(array $response): string {
    $row = $response['data'][0] ?? [];
    $http=$response['_cdc_transport']['http']??null;$operation=$response['_cdc_transport']['operation']??'WRITE';
    if(($row['status']??'')==='error') throw new CrmError(false,crmDiagnostic($response,$http,$operation));
    if (($row['status'] ?? '') !== 'success' || ($row['code'] ?? '') !== 'SUCCESS' || empty($row['details']['id'])) throw new CrmError(true,crmDiagnostic($response,$http,$operation));
    return (string)$row['details']['id'];
}

function contactPatch(array $existing, array $lead, string $text): array {
    $patch = ['Description'=>trim((string)($existing['Description'] ?? ''))."\n\n--- Demande de ressource ---\n".$text];
    if (trim((string)($existing['First_Name'] ?? '')) === '') $patch['First_Name'] = $lead['prenom'];
    $last = trim((string)($existing['Last_Name'] ?? ''));
    if (!empty($lead['nom']) && in_array($last, ['', 'Nom à confirmer', 'Last name to confirm', 'Demande de ressource'], true)) {
        $patch['Last_Name'] = $lead['nom'];
    }
    if (trim((string)($existing['Email'] ?? '')) === '') $patch['Email'] = $lead['courriel'];
    if ($lead['telephone'] !== '' && trim((string)($existing['Phone'] ?? '')) === '') $patch['Phone'] = $lead['telephone'];
    if (trim((string)($existing['Lead_Source'] ?? '')) === '') $patch['Lead_Source'] = 'Site web - Courtier du Coin';
    return $patch;
}

function legacyFingerprint(array $lead): string {
    return hash('sha256',json_encode([$lead['source'],$lead['lang'],$lead['prenom'],$lead['courriel'],$lead['telephone'],$lead['consent_marketing']],JSON_UNESCAPED_UNICODE));
}

function fingerprint(array $lead): string {
    $legacy = legacyFingerprint($lead);
    if (empty($lead['nom'])) return $legacy;
    return hash('sha256', $legacy."\0".$lead['nom']);
}

function mailRevision(array $lead): ?int {
    $revision = $lead['route']['mail_revision'] ?? null;
    return $lead['route']['delivery'] === 'email' && is_int($revision) && $revision > 0 ? $revision : null;
}

function deliverMail(array $lead, array &$state, callable $save, callable $sendMail, string $pdf): array {
    if ($state['mail']==='PLANNED' || $state['mail']==='AMBIGUOUS') throw new RequestError('MAIL_REVIEW_REQUIRED',409);
    $state['mail']='PLANNED';$save($state);
    try { $accepted=$sendMail($lead,$pdf); }
    catch (\Throwable $e) { $state['mail']='AMBIGUOUS';$save($state);throw new RequestError('MAIL_REVIEW_REQUIRED',409); }
    if (!$accepted) { $state['mail']='NEW';$save($state);throw new RequestError('MAIL_NOT_ACCEPTED'); }
    $state['mail']='CONFIRMED';$state['mail_accepted_at']=gmdate('c');
    $revision = mailRevision($lead);
    if ($revision !== null) $state['mail_revision'] = $revision;
    $save($state);
    return ['ok'=>true,'delivery'=>'email'];
}

function finishRevisedMail(array $lead, array &$state, callable $save, callable $sendMail, string $pdf): ?array {
    $revision = mailRevision($lead);
    if ($revision === null || ($state['contact'] ?? '') !== 'CONFIRMED' || ($state['deal'] ?? '') !== 'CONFIRMED') {
        return null;
    }
    // The request has already been validated and loaded under its email/source/language lock.
    // New details must not reopen the completed CRM phases of a guide resend.
    if ($state['mail'] === 'CONFIRMED' && ($state['mail_revision'] ?? 0) >= $revision) {
        return ['ok'=>true,'delivery'=>'email'];
    }
    return deliverMail($lead,$state,$save,$sendMail,$pdf);
}

function process(array $lead, array &$state, callable $save, callable $api, callable $sendMail, array $target, string $pdf): array {
    $mailOnlyResult = finishRevisedMail($lead,$state,$save,$sendMail,$pdf);
    if ($mailOnlyResult !== null) return $mailOnlyResult;
    prepareRetry($lead,$state,$save);
    if (($state['mail'] ?? '') === 'CONFIRMED') return ['ok'=>true,'delivery'=>$lead['route']['delivery']];
    $marker='CDC-RESOURCE:'.$state['id'];
    $text=description($lead,$marker,$state['timestamp']);
    $search=$api('GET','/Contacts/search?email='.rawurlencode($lead['courriel']),null);
    $matches=array_values(array_filter($search['data'] ?? [], static fn($c)=>strtolower((string)($c['Email']??''))===$lead['courriel']));
    if (count($matches)>1) throw new RequestError('CRM_MULTIPLE_CONTACTS',409);
    $existing=$matches[0] ?? null;
    if ($state['contact'] !== 'NEW' && $state['contact'] !== 'CONFIRMED') {
        if ($existing && str_contains((string)($existing['Description'] ?? ''),$marker)) { $state['contact']='CONFIRMED';$state['contact_id']=(string)$existing['id'];$save($state); }
        else throw new RequestError('CRM_CONTACT_REVIEW_REQUIRED',409);
    }
    if ($state['contact'] === 'NEW') {
        if ($existing) { $data=contactPatch($existing,$lead,$text);$method='PUT';$path='/Contacts/'.rawurlencode((string)$existing['id']); }
        else {
            $data=['First_Name'=>$lead['prenom'],'Last_Name'=>!empty($lead['nom']) ? $lead['nom'] : ($lead['lang']==='en' ? 'Last name to confirm' : 'Nom à confirmer'),'Email'=>$lead['courriel'],'Phone'=>$lead['telephone'],'Lead_Source'=>'Site web - Courtier du Coin','Description'=>$text];
            $method='POST';$path='/Contacts';
        }
        $state['contact']='PLANNED';$save($state);
        try { $response=$api($method,$path,['data'=>[$data],'trigger'=>[]]);$id=successfulId($response); }
        catch (CrmError $e) {
            $state['contact']=$e->ambiguous?'AMBIGUOUS':'NEW';$state['last_error']=$e->diagnostic+['phase'=>'contact'];$save($state);
            if(!$e->ambiguous)throw $e;
            throw new RequestError('CRM_CONTACT_REVIEW_REQUIRED',409);
        }
        catch (\Throwable $e) { $state['contact']='AMBIGUOUS';$save($state);throw new RequestError('CRM_CONTACT_REVIEW_REQUIRED',409); }
        $state['contact_id']=$id;$state['contact']='CONFIRMED';$save($state);
    }
    $name='[WEB]['.$lead['route']['code'].'] '.$lead['route']['label'].' — '.$lead['prenom'].' ['.$state['id'].']';
    if ($state['deal'] !== 'NEW' && $state['deal'] !== 'CONFIRMED') {
        $found=$api('GET','/Pipelines/search?criteria='.rawurlencode('(Deal_Name:equals:'.$name.')'),null);
        $found=array_values(array_filter($found['data'] ?? [],static fn($d)=>($d['Deal_Name']??'')===$name && (string)($d['Contact_Name']['id']??'')===$state['contact_id'] && str_contains((string)($d['Description']??''),$marker)));
        if (count($found)!==1) throw new RequestError('CRM_DEAL_REVIEW_REQUIRED',409);
        $state['deal_id']=(string)$found[0]['id'];$state['deal']='CONFIRMED';$save($state);
    }
    if ($state['deal'] === 'NEW') {
        $state['deal']='PLANNED';$save($state);
        try { $result=$api('POST','/Pipelines',['data'=>[[
            'Deal_Name'=>$name,'Contact_Name'=>['id'=>$state['contact_id']],'Pipeline'=>['id'=>$target['pipeline_id'],'name'=>$target['pipeline_name']],
            'Sub_Pipeline'=>$target['sub_pipeline'],'Stage'=>'Qualification','Closing_Date'=>gmdate('Y-m-d',strtotime($state['timestamp'])+90*86400),'Description'=>$text,
        ]],'trigger'=>[]]);$id=successfulId($result); }
        catch (CrmError $e) {
            $state['deal']=$e->ambiguous?'AMBIGUOUS':'NEW';$state['last_error']=$e->diagnostic+['phase'=>'deal'];$save($state);
            if(!$e->ambiguous)throw $e;
            throw new RequestError('CRM_DEAL_REVIEW_REQUIRED',409);
        }
        catch (\Throwable $e) { $state['deal']='AMBIGUOUS';$save($state);throw new RequestError('CRM_DEAL_REVIEW_REQUIRED',409); }
        $state['deal_id']=$id;$state['deal']='CONFIRMED';$save($state);
    }
    if ($lead['route']['delivery']==='download') { $state['mail']='CONFIRMED';$save($state);return ['ok'=>true,'delivery'=>'download']; }
    return deliverMail($lead,$state,$save,$sendMail,$pdf);
}

function mime(array $lead, string $pdf): array {
    $part=$lead['route']['pdf'][$lead['lang']];
    $name=$part['filename'];
    if (!preg_match('/^[A-Za-z0-9_.-]+\.pdf$/',$name)) throw new RequestError('INVALID_ATTACHMENT');
    $boundary='cdc_'.bin2hex(random_bytes(18));
    $en=$lead['lang']==='en';
    $subject=$en?'Your confidential plan — '.$lead['route']['region']:'Votre plan confidentiel — '.$lead['route']['region'];
    $text=$en?"Hello,\r\n\r\nYour confidential plan is attached. Pierre can follow up on your request.\r\n\r\nPierre Dalpé\r\nResidential and commercial real estate broker\r\nPierre Dalpe Inc.\r\nGroupe Sutton Performer inc. — Real estate agency\r\n514-216-4013\r\n":"Bonjour,\r\n\r\nVotre plan confidentiel est joint à ce courriel. Pierre pourra faire le suivi de votre demande.\r\n\r\nPierre Dalpé\r\nCourtier immobilier résidentiel et commercial\r\nPierre Dalpe Inc.\r\nGroupe Sutton Performer inc. — Agence immobilière\r\n514-216-4013\r\n";
    $body="--$boundary\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n".chunk_split(base64_encode($text),76,"\r\n")."\r\n--$boundary\r\nContent-Type: application/pdf; name=\"$name\"\r\nContent-Disposition: attachment; filename=\"$name\"\r\nContent-Transfer-Encoding: base64\r\n\r\n".chunk_split(base64_encode($pdf),76,"\r\n")."\r\n--$boundary--\r\n";
    return ['to'=>$lead['courriel'],'subject'=>'=?UTF-8?B?'.base64_encode($subject).'?=','body'=>$body,'headers'=>[
        'From'=>'Courtier du Coin <pierre@courtierducoin.ca>','Reply-To'=>'pierre@courtierducoin.ca','MIME-Version'=>'1.0','Content-Type'=>'multipart/mixed; boundary="'.$boundary.'"',
    ]];
}
