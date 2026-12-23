<?php
declare(strict_types=1);
ini_set('display_errors','0');ini_set('display_startup_errors','0');ini_set('log_errors','0');ini_set('zend.exception_ignore_args','1');error_reporting(0);
http_response_code(403);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private, max-age=0');header('Pragma: no-cache');
header('Referrer-Policy: no-referrer');header('X-Robots-Tag: noindex, nofollow');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
try{
 if(PHP_SAPI!=='litespeed'||!function_exists('posix_geteuid')||($_SERVER['HTTP_HOST']??null)!=='go.courtierducoin.ca'||($_SERVER['HTTPS']??null)!=='on')throw new RuntimeException('CLOSED');
 $owner=posix_geteuid();$domains='/home/u'.$owner.'/domains';
 if($owner<=0||__DIR__!==$domains.'/courtierducoin.ca/public_html/go'||realpath(__DIR__)!==__DIR__)throw new RuntimeException('CLOSED');
 $entry=$domains.'/cornflowerblue-lion-654310.hostingersite.com/q2-deployment/qr-simple-20261007/postal-runtime-20261011/entry.php';
 if(is_link($entry)||realpath($entry)!==$entry||fileowner($entry)!==$owner||hash_file('sha256',$entry)!=='d171afd1f65831d8cd2085428ae9a4851a5b2231c68edd733a9b7bc60c766850')throw new RuntimeException('CLOSED');
 require $entry;exit;
}catch(Throwable){}
echo '{"status":"closed"}';
