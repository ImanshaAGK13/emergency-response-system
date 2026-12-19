export function notImplemented(memberLabel, feature) {
  return (_req, res) => {
    res.status(501).json({
      success: false,
      message: `TODO (${memberLabel}): Implement ${feature}`,
    });
  };
}
