<?php
declare(strict_types=1);
use CourtierDuCoin\Resources\RequestError;
require __DIR__.'/resource-request-lib.php';
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store, private, max-age=0');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
ini_set('display_errors','0');

$locks=[];
try {
    if (($_SERVER['REQUEST_METHOD']??'')!=='POST') throw new RequestError('METHOD_NOT_ALLOWED',405);
    if (($_SERVER['HTTPS']??'')!=='on' && ($_SERVER['HTTPS']??'')!=='1') throw new RequestError('HTTPS_REQUIRED',403);
    if (!in_array($_SERVER['HTTP_ORIGIN']??'', ['https://www.courtierducoin.ca','https://courtierducoin.ca'],true)) throw new RequestError('ORIGIN_REQUIRED',403);
    if ((int)($_SERVER['CONTENT_LENGTH']??0)>32768 || count($_POST)>45) throw new RequestError('REQUEST_TOO_LARGE',413);
    $catalogue=require __DIR__.'/resource-request-catalog.php';
    $lead=CourtierDuCoin\Resources\validate($_POST,$catalogue);
    $private=dirname(__DIR__,2).'/.resource-plans-20261125';
    if (!is_dir($private) || is_link($private)) throw new RequestError('RESOURCE_UNAVAILABLE');
    $privateReal=realpath($private);
    $part=$lead['route']['pdf'][$lead['lang']];
    $path=realpath($private.'/pdfs/'.$part['filename']);
    if (!$path || !str_starts_with($path,$privateReal.'/pdfs/') || is_link($private.'/pdfs/'.$part['filename']) || !is_file($path) || filesize($path)>5000000 || !hash_equals($part['sha256'],hash_file('sha256',$path))) throw new RequestError('RESOURCE_UNAVAILABLE');
    $pdf=file_get_contents($path);
    if ($pdf===false || !str_starts_with($pdf,'%PDF-')) throw new RequestError('RESOURCE_UNAVAILABLE');
    $store=$private.'/state';
    if (!is_dir($store) && !mkdir($store,0700)) throw new RequestError('STORAGE_UNAVAILABLE');
    if (is_link($store) || realpath($store)!==$privateReal.'/state') throw new RequestError('STORAGE_UNAVAILABLE');
    $atomic=static function(string $path,array $state):void {
        $tmp=$path.'.'.bin2hex(random_bytes(8)).'.tmp';
        $handle=fopen($tmp,'x');
        if (!$handle) throw new RequestError('STORAGE_UNAVAILABLE');
        chmod($tmp,0600);
        $json=json_encode($state,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
        try { if (fwrite($handle,$json)!==strlen($json) || !fflush($handle)) throw new RequestError('STORAGE_UNAVAILABLE'); if(function_exists('fsync') && !fsync($handle))throw new RequestError('STORAGE_UNAVAILABLE'); }
        finally { fclose($handle); }
        if (!rename($tmp,$path)) throw new RequestError('STORAGE_UNAVAILABLE');
    };
    $emailKey=hash('sha256',$lead['courriel']);
    foreach (['email-'.$emailKey,'ip-'.hash('sha256',(string)($_SERVER['REMOTE_ADDR']??''))] as $key) {
        $p=$store.'/'.$key.'.lock';
        if (is_link($p)) throw new RequestError('STORAGE_UNAVAILABLE');
        $handle=fopen($p,'c');
        if (!$handle || !flock($handle,LOCK_EX|LOCK_NB)) throw new RequestError('REQUEST_BUSY',429);
        chmod($p,0600);$locks[]=$handle;
    }
    $statePath=$store.'/request-'.hash('sha256',$lead['courriel']."\0".$lead['source']."\0".$lead['lang']).'.json';
    if (is_link($statePath)) throw new RequestError('STORAGE_UNAVAILABLE');
    $state=is_file($statePath)?json_decode(file_get_contents($statePath),true,512,JSON_THROW_ON_ERROR):[];
    if (!is_array($state)) throw new RequestError('STORAGE_UNAVAILABLE');
    $save=static function(array $data)use($atomic,$statePath):void{$atomic($statePath,$data);};
    foreach ([['email-'.$emailKey,8],['ip-'.hash('sha256',(string)($_SERVER['REMOTE_ADDR']??'')),60]] as [$key,$max]) {
            if ($state && str_starts_with($key,'email-')) continue;
            $p=$store.'/rate-'.$key.'.json';
            if (is_link($p)) throw new RequestError('STORAGE_UNAVAILABLE');
            $rate=is_file($p)?json_decode(file_get_contents($p),true,512,JSON_THROW_ON_ERROR):[];
            $rate=array_values(array_filter($rate,static fn($t)=>is_int($t)&&$t>time()-3600));
            if(count($rate)>=$max)throw new RequestError('RATE_LIMITED',429);
            $rate[]=time();$atomic($p,$rate);
    }
    $send=static function(array $lead,string $pdf)use($private):bool {
        $directory=$private.'/mail-v1';
        if(!is_file($directory.'/mail-transport.php')||is_link($directory))return false;
        require_once $directory.'/mail-transport.php';
        return CourtierDuCoin\ResourceMail\send($lead,$pdf,$directory);
    };
    $mailOnlyResult = CourtierDuCoin\Resources\finishRevisedMail($lead,$state,$save,$send,$pdf);
    if ($mailOnlyResult !== null) {
        echo json_encode($mailOnlyResult,JSON_UNESCAPED_UNICODE);
        return;
    }
    CourtierDuCoin\Resources\prepareRetry($lead,$state,$save);
    if (($state['mail']??'')==='CONFIRMED') {
        echo json_encode(['ok'=>true,'delivery'=>$lead['route']['delivery']]);
        return;
    }
    $config=require __DIR__.'/bigin-config.php';
    foreach (['client_id','client_secret','refresh_token','accounts_url','api_url'] as $key) if(empty($config[$key]))throw new RequestError('CRM_UNAVAILABLE');
    $accounts=rtrim((string)$config['accounts_url'],'/');$base=rtrim((string)$config['api_url'],'/').'/bigin/v2';
    foreach ([$accounts,$base] as $url) if(parse_url($url,PHP_URL_SCHEME)!=='https')throw new RequestError('CRM_UNAVAILABLE');
    $curl=static function(string $url,string $method,array $headers,?string $body,bool $write,string $operation):array {
        $ch=curl_init($url);
        curl_setopt_array($ch,[CURLOPT_CUSTOMREQUEST=>$method,CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>8,CURLOPT_TIMEOUT=>20,CURLOPT_HTTPHEADER=>$headers,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_FOLLOWLOCATION=>false]);
        if($body!==null)curl_setopt($ch,CURLOPT_POSTFIELDS,$body);
        $raw=curl_exec($ch);$status=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);$error=curl_errno($ch);curl_close($ch);
        return CourtierDuCoin\Resources\crmResponse($raw,$status,$error,$write,$operation);
    };
    $token=$curl($accounts.'/oauth/v2/token','POST',['Content-Type: application/x-www-form-urlencoded'],http_build_query(['grant_type'=>'refresh_token','client_id'=>$config['client_id'],'client_secret'=>$config['client_secret'],'refresh_token'=>$config['refresh_token']]),false,'AUTH');
    if(empty($token['access_token']))throw new RequestError('CRM_UNAVAILABLE');
    $auth=['Authorization: Zoho-oauthtoken '.$token['access_token'],'Content-Type: application/json'];
    $api=static function(string $method,string $path,?array $data)use($curl,$base,$auth):array {
        $write=$method!=='GET';
        $operation=str_starts_with($path,'/Contacts')?'CONTACT':(str_starts_with($path,'/Pipelines')?'PIPELINE':'OTHER');
        $operation.=$write?'_WRITE':'_READ';
        return $curl($base.$path,$method,$auth,$data===null?null:json_encode($data,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),$write,$operation);
    };
    $target=require $private.'/pipeline-target.php';
    $result=CourtierDuCoin\Resources\process($lead,$state,$save,$api,$send,$target,$pdf);
    echo json_encode($result,JSON_UNESCAPED_UNICODE);
} catch (RequestError $error) {
    if($error instanceof CourtierDuCoin\Resources\CrmError && isset($state,$save) && is_array($state)) {
        if(array_diff_assoc($error->diagnostic,$state['last_error']??[]))$state['last_error']=$error->diagnostic;
        try{$save($state);}catch(\Throwable $ignored){}
    }
    http_response_code($error->httpStatus);
    $english=($_POST['langue']??'')==='English';
    $review=str_contains($error->getMessage(),'REVIEW') || $error->httpStatus===409;
    $message=$review?($english?'Your request needs verification. Please call Pierre at 514-216-4013.':'Votre demande nécessite une vérification. Appelez Pierre au 514-216-4013.'):
        ($error->httpStatus===422?($english?'Enter your first name, a valid email and phone number, and agree to this request.':'Inscrivez votre prénom, un courriel et un téléphone valides, puis acceptez le traitement de la demande.'):
        ($english?'Your request could not be completed. Please try again or call Pierre at 514-216-4013.':'Votre demande n’a pas pu être complétée. Réessayez ou appelez Pierre au 514-216-4013.'));
    if ($error->getMessage() === 'LAST_NAME_REQUIRED') {
        $message = $english ? 'Enter your last name (up to 80 characters).' : 'Inscrivez votre nom (80 caractères au maximum).';
    }
    echo json_encode(['ok'=>false,'message'=>$message,'code'=>$error->getMessage()],JSON_UNESCAPED_UNICODE);
    error_log('CDC resource request: '.$error->getMessage());
} catch (\Throwable $error) {
    http_response_code(503);echo json_encode(['ok'=>false,'message'=>'Service temporarily unavailable / Service temporairement indisponible.']);
    error_log('CDC resource request: INTERNAL_ERROR');
} finally {
    foreach(array_reverse($locks) as $handle){flock($handle,LOCK_UN);fclose($handle);}
}
