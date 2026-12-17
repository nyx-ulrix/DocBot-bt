using UnityEditor;
using UnityEngine;

// Headless WebGL build into <repo>/webgl (Brotli, served as static files by deploy/deployer.json):
// Unity.exe -batchmode -quit -projectPath <this project> -executeMethod WebGLBuild.Build -logFile -
public static class WebGLBuild
{
    [MenuItem("Build/WebGL (Brotli)")]
    public static void Build()
    {
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Brotli;
        PlayerSettings.WebGL.decompressionFallback = false;
        var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
        {
            scenes = new[] { "Assets/Scenes/Hospital.unity" },
            locationPathName = "../webgl",
            target = BuildTarget.WebGL,
        });
        Debug.Log("WebGL build: " + report.summary.result);
        if (report.summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded) EditorApplication.Exit(1);
    }
}
