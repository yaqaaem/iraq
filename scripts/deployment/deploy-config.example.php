<?php
declare(strict_types=1);

/**
 * IraqYar DirectAdmin Deployment — Sample Configuration (NO SECRETS)
 *
 * Copy this file to a private directory OUTSIDE public_html (e.g. /home/YOUR_DA_USER/iraqyar-deploy/deploy-config.php),
 * set permissions to 0600, and customize the absolute paths for your DirectAdmin account.
 *
 * Never upload this file or iraqyar-deploy.php into public_html.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Forbidden: CLI only.\n");
}

return [
    // Canonical real path to your domain's public_html directory on DirectAdmin
    'root' => '/home/YOUR_DA_USER/domains/emam.my/public_html',

    // Private 0700 state directory strictly outside public_html (stores manifest, journals, quarantine backups)
    'state' => '/home/YOUR_DA_USER/domains/emam.my/iraqyar-deploy-state',

    // Default staging location where you upload public_html.zip, public_html.zip.sha256, and deployment-manifest.json
    'zip' => '/home/YOUR_DA_USER/iraqyar-releases/public_html.zip',
    'sha256' => '/home/YOUR_DA_USER/iraqyar-releases/public_html.zip.sha256',
    'manifest' => '/home/YOUR_DA_USER/iraqyar-releases/deployment-manifest.json',

    // Minimum days an old hashed JS/CSS/font/Workbox asset must stay retired before `cleanup` can quarantine it
    // HARD MINIMUM: 7 days (values below 7 are rejected)
    'grace_days' => 7,

    // Optional private log file outside public_html (recommended for one-shot DirectAdmin Cron runs)
    'log' => '/home/YOUR_DA_USER/domains/emam.my/iraqyar-deploy-state/deploy.log',

    // Optional site origin used ONLY when running `verify`
    'url' => 'https://emam.my',
];
