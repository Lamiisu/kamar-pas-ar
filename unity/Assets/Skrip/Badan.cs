using UnityEngine;

// Geometri badan: dari titik pose menjadi "kerangka" tempat baju ditempel.
// Semua koordinat dalam piksel gambar, y ke bawah.
public struct Titik
{
    public Vector2 p;
    public float v; // seberapa terlihat (0..1)
}

public class Lengan
{
    public Vector2 bahu, siku, pergelangan;
}

public class Badan
{
    const float Terlihat = 0.5f;

    public float lebar, lebarPinggul;
    public Vector2 tengahBahu, tengahPinggul, arahSamping, arahPinggul, arahBawah;
    public Lengan kiri, kanan; // kiri/kanan menurut layar

    // null kalau kedua bahu tidak terlihat
    public static Badan Bangun(Titik[] t)
    {
        if (t == null || t[11].v < Terlihat || t[12].v < Terlihat) return null;
        bool tukar = t[11].p.x > t[12].p.x;
        int a = tukar ? 12 : 11, b = tukar ? 11 : 12;

        var bd = new Badan();
        bd.lebar = Vector2.Distance(t[a].p, t[b].p);
        if (bd.lebar < 8) return null;
        bd.arahSamping = (t[b].p - t[a].p).normalized;
        bd.arahBawah = new Vector2(-bd.arahSamping.y, bd.arahSamping.x);
        bd.tengahBahu = (t[a].p + t[b].p) * 0.5f;

        // Di webcam laptop pinggul sering di luar gambar: perkirakan dari lebar bahu.
        bd.tengahPinggul = bd.tengahBahu + bd.arahBawah * bd.lebar * 1.4f;
        bd.arahPinggul = bd.arahSamping;
        bd.lebarPinggul = bd.lebar * 0.72f;
        int pa = tukar ? 24 : 23, pb = tukar ? 23 : 24;
        if (t[pa].v >= Terlihat && t[pb].v >= Terlihat)
        {
            bd.tengahPinggul = (t[pa].p + t[pb].p) * 0.5f;
            var arah = (t[pb].p - t[pa].p).normalized;
            if (Vector2.Dot(arah, bd.arahSamping) < 0) arah = -arah;
            bd.arahPinggul = arah;
            bd.lebarPinggul = Vector2.Distance(t[pa].p, t[pb].p);
        }

        bd.kiri = bd.BuatLengan(t, tukar ? 12 : 11, tukar ? 14 : 13, tukar ? 16 : 15, -1);
        bd.kanan = bd.BuatLengan(t, tukar ? 11 : 12, tukar ? 13 : 14, tukar ? 15 : 16, 1);
        return bd;
    }

    Lengan BuatLengan(Titik[] t, int s, int e, int w, float luar)
    {
        var siku = t[e].v >= Terlihat ? t[e].p : t[s].p + arahBawah * lebar * 0.78f + arahSamping * luar * lebar * 0.16f;
        var pergelangan = t[w].v >= Terlihat ? t[w].p : siku + (siku - t[s].p).normalized * lebar * 0.68f;
        return new Lengan { bahu = t[s].p, siku = siku, pergelangan = pergelangan };
    }

    // u: ke samping dalam satuan lebar bahu (0 = tengah), v: ke bawah (0 = bahu, 1 = pinggul)
    public Vector2 Di(float u, float v)
    {
        var pusat = Vector2.LerpUnclamped(tengahBahu, tengahPinggul, v);
        var samping = Vector2.Lerp(arahSamping, arahPinggul, v).normalized;
        return pusat + samping * u * lebar;
    }
}

// One Euro filter: halus saat diam, tetap gesit saat bergerak.
public class Penghalus
{
    Vector2 nilai, laju;
    float waktu = -10;

    public Vector2 Saring(Vector2 p, float t)
    {
        float dt = t - waktu;
        waktu = t;
        if (dt <= 0 || dt > 0.5f)
        {
            laju = Vector2.zero;
            return nilai = p;
        }
        laju = Vector2.Lerp(laju, (p - nilai) / dt, Alfa(1f, dt));
        nilai.x += Alfa(1.2f + 0.012f * Mathf.Abs(laju.x), dt) * (p.x - nilai.x);
        nilai.y += Alfa(1.2f + 0.012f * Mathf.Abs(laju.y), dt) * (p.y - nilai.y);
        return nilai;
    }

    static float Alfa(float potong, float dt) => 1f / (1f + 1f / (2f * Mathf.PI * potong * dt));
}
