<?php

namespace Tests\Modules\Backup;

use App\Models\User;
use App\Modules\Backup\Notifications\DatabaseBackup;
use App\Modules\Core\Database\Seeders\CoreSeeder;
use App\Modules\Core\Enums\Role;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Notifications\ChannelManager;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Notification;
use PDO;
use Tests\TestCase;
use ZipArchive;

class BackupTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'sandi cadangan 123';

    private string $storage;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->storage = storage_path('framework/testing/backup-'.getmypid());
        File::ensureDirectoryExists($this->storage);
        $this->app->useStoragePath($this->storage);
        config(['modules.backup.password' => self::PASSWORD, 'modules.backup.email' => 'a@example.com, b@example.com']);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->storage);
        parent::tearDown();
    }

    public function test_the_copy_is_locked_sent_and_can_be_restored(): void
    {
        $name = "O'Brien \\ \"; DROP TABLE users;-- 🙏\nbaris dua";
        User::factory()->create(['name' => $name]);
        DB::table('cache')->insert(['key' => 'k', 'value' => 'sementara', 'expiration' => 1]);

        $this->artisan('backup:database')->assertSuccessful();

        $file = $this->files()[0];
        $this->assertSame([], File::glob($this->storage.'/app/private/backups/*.sql'));
        $this->assertStringNotContainsString("O'Brien", (string) file_get_contents($file));
        $zip = new ZipArchive;
        $zip->open($file);
        $this->assertFalse($zip->getFromIndex(0));
        $zip->setPassword(self::PASSWORD);
        $sql = (string) $zip->getFromIndex(0);
        $this->assertStringEndsWith("-- selesai\n", $sql);
        $this->assertStringNotContainsString('sementara', $sql);

        $restored = new PDO('sqlite::memory:');
        $restored->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $restored->exec($sql);
        $this->assertSame($name, $restored->query('select name from users')->fetchColumn());
        $this->assertSame(DB::table('migrations')->count(), (int) $restored->query('select count(*) from migrations')->fetchColumn());

        Notification::assertSentOnDemand(DatabaseBackup::class, fn (DatabaseBackup $mail, array $channels, AnonymousNotifiable $to) => $to->routes['mail'] === ['a@example.com', 'b@example.com']
            && $mail->path === $file && count($mail->toMail($to)->attachments) === 1);
    }

    public function test_only_the_newest_stay_and_large_ones_are_not_mailed(): void
    {
        config(['modules.backup.keep' => 2, 'modules.backup.max_mail_mb' => 0]);

        foreach ([1, 2, 3] as $ignored) {
            $this->travel(6)->hours();
            $this->artisan('backup:database')->assertSuccessful();
        }

        $this->assertCount(2, $this->files());
        Notification::assertSentOnDemand(DatabaseBackup::class, fn (DatabaseBackup $mail) => $mail->path === null);
    }

    public function test_without_a_good_password_nothing_is_made(): void
    {
        foreach ([null, 'pendek'] as $password) {
            config(['modules.backup.password' => $password]);
            $this->artisan('backup:database')->assertFailed();
        }

        $this->assertSame([], $this->files());
        Notification::assertNothingSent();
    }

    public function test_it_runs_every_six_hours(): void
    {
        $event = collect(app(Schedule::class)->events())->first(fn ($event) => str_contains((string) $event->command, 'backup:database'));

        $this->assertSame('10 5,11,17,23 * * *', $event->expression);
        $this->assertTrue($event->filtersPass($this->app));
        config(['modules.backup.password' => null]);
        $this->assertFalse($event->filtersPass($this->app));
    }

    public function test_superadmins_hear_when_the_email_fails_and_the_copy_stays(): void
    {
        $this->seed(CoreSeeder::class);
        $boss = User::factory()->create();
        $boss->assignRole(Role::Superadmin->value);
        Notification::swap(new ChannelManager($this->app));
        config(['mail.default' => 'rusak']);

        $this->artisan('backup:database')->assertFailed();

        $this->assertCount(1, $this->files());
        $this->assertSame('Cadangan database gagal', $boss->notifications()->sole()->data['title']);
    }

    /** @return list<string> */
    private function files(): array
    {
        return File::glob($this->storage.'/app/private/backups/*.zip');
    }
}
