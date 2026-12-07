# R8 is on for release. The libraries ship their own consumer rules (kotlinx.serialization, OkHttp, WorkManager,
# Wear tiles and complications), and our @Serializable classes are reached through generated serializers.
# No extra rules needed; add them here if a release build fails at runtime.
