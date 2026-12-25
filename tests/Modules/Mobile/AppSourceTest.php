<?php

namespace Tests\Modules\Mobile;

use PHPUnit\Framework\TestCase;

class AppSourceTest extends TestCase
{
    /**
     * The app is built from what is in Git. Version 1.3.0 closed at the
     * start because .gitignore had left the native code out.
     */
    public function test_native_modules_of_the_app_come_with_their_code(): void
    {
        $root = dirname(__DIR__, 3).'/mobile/modules';
        $configs = glob($root.'/*/expo-module.config.json');
        $this->assertNotEmpty($configs);

        foreach ($configs as $config) {
            foreach (json_decode((string) file_get_contents($config), true)['android']['modules'] ?? [] as $class) {
                $file = dirname($config).'/android/src/main/java/'.str_replace('.', '/', $class).'.kt';
                $this->assertFileExists($file);
                $this->assertFileExists(dirname($config).'/android/build.gradle');
            }
        }

        // Generated folders stay out, the modules' own ones do not.
        $ignored = file(dirname(__DIR__, 3).'/mobile/.gitignore', FILE_IGNORE_NEW_LINES);
        $this->assertNotContains('android/', $ignored);
        $this->assertNotContains('ios/', $ignored);
    }
}
