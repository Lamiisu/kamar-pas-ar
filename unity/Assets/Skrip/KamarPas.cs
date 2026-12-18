using System.Collections;
using Mediapipe.Tasks.Vision.PoseLandmarker;
using Unity.Collections;
using UnityEngine;
using MpImage = Mediapipe.Image;

// Pasang skrip ini pada satu GameObject kosong. Selebihnya dibuat saat Play.
public class KamarPas : MonoBehaviour
{
    [Tooltip("Kalau diisi (file .jpg yang diberi akhiran .bytes), foto ini dipakai menggantikan kamera")]
    public TextAsset fotoUji;
    Texture2D foto;
    Color32[] isiFoto, goyangan;
    public bool cermin = true;
    [Range(0.8f, 1.3f)] public float ukuran = 1f;

    PoseLandmarker pendeteksi;
    PoseLandmarkerResult hasil;
    WebCamTexture kamera;
    Camera layar;
    Texture2D gambar;
    MeshRenderer latar, pakaian;
    Mesh jaring;
    Color32[] piksel;
    int lebar, tinggi, pilihan;
    long waktuTerakhir;
    string status = "Menyiapkan...";
    readonly Penghalus[] halus = new Penghalus[33];
    readonly Titik[] titik = new Titik[33];

    IEnumerator Start()
    {
        Siapkan();
        if (fotoUji != null)
        {
            MuatFoto();
            yield break;
        }
        yield return Application.RequestUserAuthorization(UserAuthorization.WebCam);
        if (WebCamTexture.devices.Length == 0)
        {
            status = "Kamera tidak ditemukan";
            yield break;
        }
        string nama = WebCamTexture.devices[0].name;
        foreach (var d in WebCamTexture.devices)
            if (d.isFrontFacing) nama = d.name;
        kamera = new WebCamTexture(nama, 1280, 720, 30);
        kamera.Play();
    }

    public void Siapkan()
    {
        var model = Resources.Load<TextAsset>("pose_landmarker_lite");
        var opsi = new PoseLandmarkerOptions(
            new Mediapipe.Tasks.Core.BaseOptions(modelAssetBuffer: model.bytes),
            Mediapipe.Tasks.Vision.Core.RunningMode.VIDEO);
        pendeteksi = PoseLandmarker.CreateFromOptions(opsi);
        hasil = PoseLandmarkerResult.Alloc(1);
        for (int i = 0; i < halus.Length; i++) halus[i] = new Penghalus();

        layar = Camera.main;
        layar.orthographic = true;
        layar.clearFlags = CameraClearFlags.SolidColor;
        layar.backgroundColor = new Color32(22, 33, 62, 255);
        layar.transform.position = new Vector3(0, 0, -10);

        latar = Papan("Gambar kamera", 0);
        pakaian = Papan("Baju", 1);
        jaring = new Mesh();
        pakaian.GetComponent<MeshFilter>().mesh = jaring;
    }

    MeshRenderer Papan(string nama, int urutan)
    {
        var o = new GameObject(nama, typeof(MeshFilter), typeof(MeshRenderer));
        o.transform.SetParent(transform, false);
        var r = o.GetComponent<MeshRenderer>();
        r.material = new Material(Shader.Find("Sprites/Default"));
        r.sortingOrder = urutan;
        return r;
    }

    void Update()
    {
        if (foto != null) Proses(Goyang(Time.time), foto.width, foto.height, 0, false, false);
        else if (kamera != null && kamera.didUpdateThisFrame && kamera.width > 100)
            Proses(kamera.GetPixels32(), kamera.width, kamera.height, kamera.videoRotationAngle, kamera.videoVerticallyMirrored, cermin);
    }

    public void MuatFoto()
    {
        foto = new Texture2D(2, 2, TextureFormat.RGBA32, false);
        foto.LoadImage(fotoUji.bytes);
        isiFoto = foto.GetPixels32();
        goyangan = new Color32[isiFoto.Length];
    }

    // Geser dan perbesar foto pelan-pelan, supaya terlihat bajunya mengikuti badan.
    Color32[] Goyang(float t)
    {
        int w = foto.width, h = foto.height;
        float skala = 1.08f + 0.07f * Mathf.Sin(t * 0.9f);
        float geserX = w * 0.08f * Mathf.Sin(t * 1.3f), geserY = h * 0.02f * Mathf.Sin(t * 1.7f);
        for (int y = 0; y < h; y++)
        {
            int sy = Mathf.Clamp((int)((y - h * 0.5f - geserY) / skala + h * 0.5f), 0, h - 1);
            for (int x = 0; x < w; x++)
            {
                int sx = Mathf.Clamp((int)((x - w * 0.5f - geserX) / skala + w * 0.5f), 0, w - 1);
                goyangan[y * w + x] = isiFoto[sy * w + sx];
            }
        }
        return goyangan;
    }

    // Tegakkan gambar, cari badan, lalu tempel bajunya.
    public void Proses(Color32[] asal, int w, int h, int putar, bool terbalik, bool balikKiriKanan)
    {
        bool miring = putar == 90 || putar == 270;
        int lw = miring ? h : w, lh = miring ? w : h;
        if (lw != lebar || lh != tinggi) UbahUkuran(lw, lh);

        for (int y = 0; y < lh; y++)
            for (int x = 0; x < lw; x++)
            {
                int ux = balikKiriKanan ? lw - 1 - x : x, sx = ux, sy = y;
                if (putar == 90) { sx = w - 1 - y; sy = ux; }
                else if (putar == 180) { sx = w - 1 - ux; sy = h - 1 - y; }
                else if (putar == 270) { sx = y; sy = h - 1 - ux; }
                if (terbalik) sy = h - 1 - sy;
                piksel[y * lw + x] = asal[sy * w + sx];
            }
        gambar.SetPixels32(piksel);
        gambar.Apply(false);
        Deteksi();
    }

    void UbahUkuran(int w, int h)
    {
        lebar = w;
        tinggi = h;
        piksel = new Color32[w * h];
        gambar = new Texture2D(w, h, TextureFormat.RGBA32, false);
        latar.material.mainTexture = gambar;

        var m = new Mesh();
        m.vertices = new[] { Dunia(Vector2.zero), Dunia(new Vector2(w, 0)), Dunia(new Vector2(0, h)), Dunia(new Vector2(w, h)) };
        m.uv = new[] { new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 0), new Vector2(1, 0) };
        m.triangles = new[] { 0, 1, 2, 1, 3, 2 };
        m.colors = new[] { Color.white, Color.white, Color.white, Color.white };
        latar.GetComponent<MeshFilter>().mesh = m;
    }

    Vector3 Dunia(Vector2 p) => new Vector3(p.x - lebar * 0.5f, tinggi * 0.5f - p.y, 0);

    void Deteksi()
    {
        // MediaPipe membaca baris dari atas, Unity menyimpan dari bawah
        var mentah = gambar.GetRawTextureData<byte>();
        using var balik = new NativeArray<byte>(mentah.Length, Allocator.Temp);
        int baris = lebar * 4;
        for (int y = 0; y < tinggi; y++)
            NativeArray<byte>.Copy(mentah, (tinggi - 1 - y) * baris, balik, y * baris, baris);

        long waktu = System.Math.Max(waktuTerakhir + 1, (long)(Time.realtimeSinceStartupAsDouble * 1000));
        waktuTerakhir = waktu;
        using var citra = new MpImage(Mediapipe.ImageFormat.Types.Format.Srgba, lebar, tinggi, baris, balik);

        Badan badan = null;
        if (pendeteksi.TryDetectForVideo(citra, waktu, null, ref hasil) && hasil.poseLandmarks.Count > 0)
        {
            var l = hasil.poseLandmarks[0].landmarks;
            for (int i = 0; i < 33; i++)
                titik[i] = new Titik
                {
                    p = halus[i].Saring(new Vector2(l[i].x * lebar, l[i].y * tinggi), Time.realtimeSinceStartup),
                    v = l[i].visibility ?? 0,
                };
            badan = Badan.Bangun(titik);
        }
        Terdeteksi = badan != null;
        status = badan != null ? "Badan terdeteksi" : "Mundur sedikit sampai bahu terlihat";
        Kenakan(badan);
    }

    public void Kenakan(Badan badan)
    {
        jaring.Clear();
        if (badan == null) return;
        badan.lebar *= ukuran;
        var baju = Baju.Semua[pilihan];
        var foto = baju.Foto();
        var j = baju.Pasang(badan);
        var v = new Vector3[j.titik.Count];
        var uv = new Vector2[v.Length];
        var warna = new Color[v.Length];
        for (int i = 0; i < v.Length; i++)
        {
            v[i] = Dunia(j.titik[i]);
            uv[i] = new Vector2(j.sumber[i].x / foto.width, 1 - j.sumber[i].y / foto.height);
            warna[i] = Color.white;
        }
        jaring.vertices = v;
        jaring.uv = uv;
        jaring.colors = warna;
        jaring.SetTriangles(j.segitiga, 0);
        jaring.RecalculateBounds();
        pakaian.material.mainTexture = foto;
    }

    void LateUpdate()
    {
        if (lebar == 0) return;
        float rasioLayar = (float)Screen.width / Screen.height;
        layar.orthographicSize = Mathf.Max(tinggi * 0.5f, lebar * 0.5f / rasioLayar);
    }

    void OnGUI()
    {
        float s = Screen.height / 720f;
        GUI.matrix = Matrix4x4.Scale(new Vector3(s, s, 1));
        float w = Screen.width / s;
        var judul = new GUIStyle(GUI.skin.label) { fontSize = 30, fontStyle = FontStyle.Bold };
        var tombol = new GUIStyle(GUI.skin.button) { fontSize = 18 };
        GUI.Label(new Rect(24, 16, 400, 44), "KAMAR PAS", judul);
        GUI.Label(new Rect(24, 58, 500, 30), status);

        float lebarTombol = Mathf.Min(180, (w - 24) / Baju.Semua.Length - 8);
        float x = (w - Baju.Semua.Length * (lebarTombol + 8)) * 0.5f;
        for (int i = 0; i < Baju.Semua.Length; i++)
        {
            GUI.color = i == pilihan ? new Color(1f, 0.8f, 0.45f) : Color.white;
            if (GUI.Button(new Rect(x + i * (lebarTombol + 8), 648, lebarTombol, 52), Baju.Semua[i].nama, tombol)) pilihan = i;
        }
        GUI.color = Color.white;
        GUI.Label(new Rect(w - 260, 20, 90, 30), "Ukuran");
        ukuran = GUI.HorizontalSlider(new Rect(w - 190, 26, 160, 24), ukuran, 0.8f, 1.3f);
    }

    public void Pilih(int i) => pilihan = i;
    public bool Terdeteksi { get; private set; }

    void OnDestroy()
    {
        if (kamera != null) kamera.Stop();
        pendeteksi?.Close();
    }
}
