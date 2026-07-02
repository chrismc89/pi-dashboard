#!/usr/bin/env bash
set -euo pipefail

###############################################################################
# decommission-source.sh
#
# Deletes the source Azure resource group after the 48-hour retention period.
# Used as part of the Azure region migration from UK South to US East.
#
# Usage:
#   ./scripts/decommission-source.sh --resource-group <source-rg-name>
#
# Requirements: 8.2
###############################################################################

RESOURCE_GROUP=""

usage() {
  echo "Usage: $0 --resource-group <resource-group-name>"
  echo ""
  echo "Options:"
  echo "  --resource-group    Name of the source resource group to delete"
  echo "  --help              Show this help message"
  exit 1
}

# Parse arguments
while [[ $# -gt 0 ]]; do
  case "$1" in
    --resource-group)
      RESOURCE_GROUP="$2"
      shift 2
      ;;
    --help)
      usage
      ;;
    *)
      echo "ERROR: Unknown parameter: $1"
      usage
      ;;
  esac
done

# Validate required parameters
if [[ -z "$RESOURCE_GROUP" ]]; then
  echo "ERROR: --resource-group is required."
  usage
fi

echo "============================================"
echo " Decommissioning Source Resource Group"
echo "============================================"
echo "Resource Group: $RESOURCE_GROUP"
echo ""

# Verify the resource group exists before attempting deletion
echo "Verifying resource group exists..."
if ! az group show --name "$RESOURCE_GROUP" --output none 2>/dev/null; then
  echo "ERROR: Resource group '$RESOURCE_GROUP' does not exist or is not accessible."
  exit 1
fi

# Initiate resource group deletion (non-blocking)
echo "Initiating deletion of resource group '$RESOURCE_GROUP'..."
if az group delete --name "$RESOURCE_GROUP" --yes --no-wait; then
  echo ""
  echo "============================================"
  echo " Decommission Initiated Successfully"
  echo "============================================"
  echo "Resource group '$RESOURCE_GROUP' deletion has been initiated."
  echo "The deletion is running asynchronously (--no-wait)."
  echo "Use 'az group show --name $RESOURCE_GROUP' to check status."
  echo ""
else
  echo ""
  echo "ERROR: Failed to initiate deletion of resource group '$RESOURCE_GROUP'."
  echo "Please check Azure CLI authentication and permissions."
  exit 1
fi
