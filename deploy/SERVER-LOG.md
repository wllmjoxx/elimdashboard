# Log server: siapa masuk, siapa mengubah, siapa menyerang

Kejadian di dalam situs (masuk, perubahan data, percobaan serangan) ada di
**Admin › Riwayat Aktivitas**. Panduan ini untuk kejadian di servernya.
Semua perintah di bawah hanya membaca, tidak mengubah apa pun.

## Hosting cPanel (dipakai sekarang)

Hosting berbagi tidak memberi akses root, jadi hanya catatan akun sendiri
yang terlihat.

| Yang dicari                    | Di mana                                 |
| ------------------------------ | --------------------------------------- |
| Siapa membuka situs, IP, waktu | cPanel › Metrics › Raw Access           |
| Pengunjung terakhir dan galat  | cPanel › Metrics › Visitors, Errors     |
| Login terakhir ke cPanel       | IP "Last Login" di halaman depan cPanel |
| File yang baru berubah         | perintah di bawah                       |

```bash
# Login Terminal/SSH (bila hosting mengizinkan)
last -a | head -20

# File PHP yang berubah 7 hari terakhir. Di luar jadwal deploy = curigai.
find ~/ggpelim -name '*.php' -mtime -7 -not -path '*/storage/framework/*' | head -50

# IP yang paling sering mencari celah
grep -hEi 'wp-login|\.env|xmlrpc|phpmyadmin' ~/access-logs/* | awk '{print $1}' | sort | uniq -c | sort -rn | head
```

Untuk menahan IP: cPanel › Security › IP Blocker.

## VPS (bila pindah nanti, Ubuntu/Debian dengan akses sudo)

```bash
# Siapa sedang dan pernah masuk
who
last -a | head -20

# Login SSH berhasil dan gagal
sudo journalctl -u ssh --since "7 days ago" | grep -E 'Accepted|Failed'

# IP yang paling sering mencoba menebak password
sudo lastb -a | awk '{print $NF}' | sort | uniq -c | sort -rn | head

# Siapa menjalankan perintah sebagai root
sudo journalctl _COMM=sudo --since "7 days ago" | grep COMMAND

# Paket yang dipasang atau diperbarui
grep -E ' (install|upgrade|remove) ' /var/log/dpkg.log | tail -20
```

Dua alat yang layak dipasang di VPS:

- `fail2ban`: memblokir IP yang berkali-kali gagal login.
- `auditd`: mencatat siapa mengubah file penting, misalnya
  `sudo auditctl -w /etc -p wa -k sistem`, dibaca dengan `sudo ausearch -k sistem -i`.
