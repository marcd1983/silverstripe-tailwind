<?php

use SilverStripe\Control\HTTPApplication;
use SilverStripe\Control\HTTPRequestBuilder;
use SilverStripe\Core\CoreKernel;

// Find autoload.php
if (file_exists(__DIR__ . '/../vendor/autoload.php')) {
    require __DIR__ . '/../vendor/autoload.php';
} elseif (file_exists(__DIR__ . '/vendor/autoload.php')) {
    require __DIR__ . '/vendor/autoload.php';
} else {
    header('HTTP/1.1 500 Internal Server Error');
    echo "autoload.php not found";
    exit(1);
}

// Static publishing (silverstripe/staticpublishqueue): serve the saved copy
// of this page, if there is one, without starting Silverstripe. Only GET and
// HEAD requests; URLs with a query string (?flush, ?stage=Stage, searches)
// and logged-in CMS users (bypassStaticCache cookie) always get the live page.
$staticHandler = __DIR__ . '/../vendor/silverstripe/staticpublishqueue/includes/staticrequesthandler.php';
if (in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true) && is_file($staticHandler)) {
    $serveStatic = require $staticHandler;
    if ($serveStatic(dirname(__DIR__) . '/static-cache') !== false) {
        exit;
    }
}

// Build request and detect flush
$request = HTTPRequestBuilder::createFromEnvironment();

// Default application
$kernel = new CoreKernel(BASE_PATH);
$app = new HTTPApplication($kernel);
$response = $app->handle($request);
$response->output();
