plugins { java }

java { toolchain { languageVersion = JavaLanguageVersion.of(25) } }

repositories {
  for (name in listOf("assembly-engine", "assembly-studio")) {
    maven("https://maven.pkg.github.com/assemblyengineers/$name") {
      credentials {
        username = providers.gradleProperty("githubPackagesUsername").orNull
        password = providers.gradleProperty("githubPackagesPassword").orNull
      }
      content { includeGroup("org.assemblyengine") }
    }
  }
  mavenCentral()
}

val authoring by sourceSets.creating
val studio by sourceSets.creating

dependencies {
  compileOnly("org.assemblyengine:extension-api:0.5.25")
  "authoringCompileOnly"("org.assemblyengine:extension-api:0.5.25")
  "authoringCompileOnly"("org.assemblyengine:authoring-api:0.2.9")
  "studioCompileOnly"("org.assemblyengine:studio-api:2.2.1")

  // The tests run the Studio part without Studio.
  testImplementation(studio.output)
  testImplementation("org.assemblyengine:studio-testkit:2.2.1")
  testImplementation(platform("org.junit:junit-bom:6.1.3"))
  testImplementation("org.junit.jupiter:junit-jupiter")
  testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.test {
  useJUnitPlatform()
  systemProperty("java.awt.headless", "true")
}

// The engine refuses the compressed folder entries that Gradle writes by default.
tasks.withType<Jar>().configureEach { entryCompression = ZipEntryCompression.STORED }

// The authoring and Studio parts are jars of their own inside the extension's jar.
val parts = listOf(authoring, studio).map { part ->
  tasks.register<Jar>("${part.name}Part") {
    from(part.output)
    archiveFileName = "${part.name}.jar"
    destinationDirectory = layout.buildDirectory.dir("parts")
  }
}

tasks.jar {
  from("component.json")
  into("META-INF/assembly") { from(parts) }
}
