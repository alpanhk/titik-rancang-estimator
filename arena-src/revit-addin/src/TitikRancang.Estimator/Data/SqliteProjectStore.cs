using System;
using System.IO;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using TitikRancang.Estimator.Core;
namespace TitikRancang.Estimator.Data;
/// Satu transaksi menyimpan keadaan kerja dan riwayat revisi. Tidak ada koneksi ke RVT.
public sealed class SqliteProjectStore : IDisposable
{
    private readonly FileStream lease; private readonly SqliteConnection connection;
    public string PathName { get; }
    public ProjectData Data { get; private set; } = null!;
    public SqliteProjectStore(string path, ProjectData? initial = null)
    {
        PathName = Path.GetFullPath(path); if (initial != null && File.Exists(PathName)) throw new IOException("Berkas sudah ada. Pilih nama baru; berkas lama tidak ditimpa."); if (initial == null && !File.Exists(PathName)) throw new FileNotFoundException("Berkas proyek tidak ditemukan.");
        lease = new FileStream(PathName + ".lock", FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None); connection = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = PathName, Mode = initial == null ? SqliteOpenMode.ReadWrite : SqliteOpenMode.ReadWriteCreate, Pooling = false }.ToString());
        try { connection.Open(); if (initial != null) { Exec("PRAGMA journal_mode=DELETE;PRAGMA synchronous=FULL;CREATE TABLE tre_meta(schema_version INTEGER NOT NULL);INSERT INTO tre_meta VALUES(2);CREATE TABLE tre_versions(rev INTEGER PRIMARY KEY,at TEXT NOT NULL,note TEXT NOT NULL,payload TEXT NOT NULL);"); Data = initial; Save(initial, "Pembuatan proyek"); } else { using var check = connection.CreateCommand(); check.CommandText = "SELECT COUNT(*) FROM sqlite_master WHERE name='tre_meta'"; if (Convert.ToInt32(check.ExecuteScalar()) != 1) throw new InvalidDataException("Berkas bukan proyek .tre versi 2. Data asli tidak diubah. Simpan cadangan sebelum migrasi."); using var v = connection.CreateCommand(); v.CommandText = "SELECT schema_version FROM tre_meta"; if (Convert.ToInt32(v.ExecuteScalar()) != 2) throw new InvalidDataException("Format .tre belum didukung. Berkas asli tidak diubah."); using var q = connection.CreateCommand(); q.CommandText = "SELECT payload FROM tre_versions ORDER BY rev DESC LIMIT 1"; Data = JsonSerializer.Deserialize<ProjectData>(Convert.ToString(q.ExecuteScalar()) ?? "") ?? throw new InvalidDataException("Isi proyek tidak dapat dibaca."); Data.Validate(); } }
        catch { connection.Dispose(); lease.Dispose(); throw; }
    }
    private void Exec(string sql) { using var cmd = connection.CreateCommand(); cmd.CommandText = sql; cmd.ExecuteNonQuery(); }
    private void Save(ProjectData p, string note) { p.Validate(); using var tx = connection.BeginTransaction(); using var cmd = connection.CreateCommand(); cmd.Transaction = tx; cmd.CommandText = "INSERT INTO tre_versions(rev,at,note,payload) VALUES($r,$d,$n,$p)"; cmd.Parameters.AddWithValue("$r", ++p.Version); cmd.Parameters.AddWithValue("$d", DateTime.UtcNow.ToString("O")); cmd.Parameters.AddWithValue("$n", note); cmd.Parameters.AddWithValue("$p", JsonSerializer.Serialize(p)); cmd.ExecuteNonQuery(); tx.Commit(); Data = p; }
    public void Edit(string note, Action<ProjectData> change) { var copy = JsonSerializer.Deserialize<ProjectData>(JsonSerializer.Serialize(Data))!; change(copy); Save(copy, note); }
    public void Backup(string path) { if (File.Exists(path)) throw new IOException("Pilih nama cadangan baru."); using var dst = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = path, Pooling = false }.ToString()); dst.Open(); connection.BackupDatabase(dst); }
    public void Dispose() { connection.Dispose(); lease.Dispose(); }
}
