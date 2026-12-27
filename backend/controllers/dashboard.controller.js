import { Call } from "../models/call.model.js";
import { Engineer } from "../models/engineer.model.js";
import { Stock } from "../models/stock.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";

export const getDashboardStats = async (req, res) => {
    try {
        const now = new Date();
        const startOfToday = new Date(now);
        startOfToday.setHours(0, 0, 0, 0);
        const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

        const activeEngineerQuery = {
            $or: [
                { status: { $regex: /^active$/i } },
                { status: { $exists: false } },
                { status: null },
                { status: "" },
            ],
        };

        const availableStockQuery = {
            status: "available",
            officeRepair: "no",
            scrap: "no",
        };

        const unassignedPendingQuery = {
            status: "pending",
            $or: [
                { engineersAssigned: { $size: 0 } },
                { engineersAssigned: { $exists: false } },
                { engineersAssigned: null },
            ],
        };

        const officeRepairQuery = {
            officeRepair: "yes",
            scrap: { $ne: "yes" },
        };

        const faultyStockQuery = {
            condition: { $in: ["faulty", "damaged"] },
            scrap: { $ne: "yes" },
        };

        const expiringAmcQuery = {
            scrap: { $ne: "yes" },
            amcEndDate: {
                $gte: startOfToday,
                $lte: thirtyDaysFromNow,
            },
        };

        const incrementDueQuery = {
            status: { $nin: ["resigned", "inactive"] },
            incrementDueDate: {
                $ne: null,
                $lte: thirtyDaysFromNow,
            },
        };

        const [
            totalCalls,
            pendingCalls,
            closedCalls,
            totalEngineers,
            activeEngineers,
            totalStocks,
            availableStocks,
            unassignedCount,
            unassignedSample,
            officeRepairCount,
            officeRepairSample,
            faultyStockCount,
            faultyStockSample,
            expiringAmcCount,
            expiringAmcSample,
            incrementDueCount,
            incrementDueSample,
            lowStockCategories,
        ] = await Promise.all([
            Call.countDocuments(),
            Call.countDocuments({ status: "pending" }),
            Call.countDocuments({ status: "completed" }),
            Engineer.countDocuments(),
            Engineer.countDocuments(activeEngineerQuery),
            Stock.countDocuments(),
            Stock.countDocuments(availableStockQuery),
            Call.countDocuments(unassignedPendingQuery),
            Call.find(unassignedPendingQuery)
                .sort({ createdAt: -1 })
                .limit(10)
                .select("callId customerName category itemName createdAt")
                .lean(),
            Stock.countDocuments(officeRepairQuery),
            Stock.find(officeRepairQuery)
                .sort({ updatedAt: -1 })
                .limit(10)
                .select("stockId itemName itemPart serialNumber modelNumber updatedAt")
                .lean(),
            Stock.countDocuments(faultyStockQuery),
            Stock.find(faultyStockQuery)
                .sort({ updatedAt: -1 })
                .limit(10)
                .select("stockId itemName condition serialNumber modelNumber")
                .lean(),
            Stock.countDocuments(expiringAmcQuery),
            Stock.find(expiringAmcQuery)
                .sort({ amcEndDate: 1 })
                .limit(10)
                .select("stockId itemName serialNumber amcStartDate amcEndDate")
                .lean(),
            Engineer.countDocuments(incrementDueQuery),
            Engineer.find(incrementDueQuery)
                .sort({ incrementDueDate: 1 })
                .limit(10)
                .select("employeeCode employeeName employeeDesignation incrementDueDate salary")
                .lean(),
            Stock.aggregate([
                { $match: availableStockQuery },
                { $group: { _id: "$itemName", count: { $sum: 1 } } },
                { $match: { count: { $lte: 2 } } },
                { $sort: { count: 1, _id: 1 } },
                { $limit: 10 },
            ]),
        ]);

        const alerts = [];

        if (unassignedCount > 0) {
            alerts.push({
                id: "unassigned-calls",
                severity: "error",
                title: "Unassigned Pending Calls",
                description: `${unassignedCount} pending call${unassignedCount > 1 ? "s have" : " has"} no engineer assigned yet.`,
                count: unassignedCount,
                route: "/v2/call-master/pending",
                routeLabel: "Open Pending Calls",
                items: unassignedSample.map((c) => ({
                    id: c.callId,
                    primary: `#${c.callId} — ${c.customerName}`,
                    secondary: `${c.category}${c.itemName ? ` (${c.itemName})` : ""}`,
                    date: c.createdAt,
                    link: `/v2/call-master/details?id=${encodeURIComponent(c.callId)}`,
                    linkLabel: "Details",
                    meta: {
                        callId: c.callId,
                        customerName: c.customerName,
                        category: c.category,
                    },
                })),
            });
        }

        if (officeRepairCount > 0) {
            alerts.push({
                id: "office-repair",
                severity: "warning",
                title: "Office Repair Queue",
                description: `${officeRepairCount} stock item${officeRepairCount > 1 ? "s are" : " is"} waiting for repair or scrap action.`,
                count: officeRepairCount,
                route: "/v2/stock/office-repair",
                routeLabel: "Open Office Repair",
                items: officeRepairSample.map((s) => ({
                    id: s.stockId,
                    primary: `${s.itemName} (#${s.stockId})`,
                    secondary: `Serial: ${s.serialNumber || "N/A"} | Model: ${s.modelNumber || "N/A"}`,
                    date: s.updatedAt,
                    link: "/v2/stock/office-repair",
                    linkLabel: "Open Page",
                    meta: {
                        stockId: s.stockId,
                        itemName: s.itemName,
                        serialNumber: s.serialNumber,
                        modelNumber: s.modelNumber,
                    },
                })),
            });
        }

        if (lowStockCategories.length > 0) {
            alerts.push({
                id: "low-stock",
                severity: "warning",
                title: "Low Available Stock Categories",
                description: `${lowStockCategories.length} item categor${lowStockCategories.length > 1 ? "ies have" : "y has"} 2 or fewer available units.`,
                count: lowStockCategories.length,
                route: "/v2/stock/current",
                routeLabel: "View Current Stock",
                items: lowStockCategories.map((cat) => ({
                    id: cat._id,
                    primary: cat._id || "Unknown",
                    secondary: `${cat.count} unit${cat.count > 1 ? "s" : ""} available`,
                    link: "/v2/stock/entry",
                    linkLabel: "Stock Entry",
                    meta: {
                        itemName: cat._id,
                        count: cat.count,
                    },
                })),
            });
        }

        if (faultyStockCount > 0) {
            alerts.push({
                id: "faulty-stock",
                severity: "warning",
                title: "Faulty / Damaged Inventory",
                description: `${faultyStockCount} non-scrap item${faultyStockCount > 1 ? "s are" : " is"} marked faulty or damaged.`,
                count: faultyStockCount,
                route: "/v2/stock/all",
                routeLabel: "Inspect All Stock",
                items: faultyStockSample.map((s) => ({
                    id: s.stockId,
                    primary: `${s.itemName} (#${s.stockId})`,
                    secondary: `Condition: ${s.condition} | Serial: ${s.serialNumber || "N/A"}`,
                    link: "/v2/stock/all",
                    linkLabel: "Open Page",
                    meta: {
                        stockId: s.stockId,
                        itemName: s.itemName,
                        condition: s.condition,
                        serialNumber: s.serialNumber,
                    },
                })),
            });
        }

        if (incrementDueCount > 0) {
            alerts.push({
                id: "increment-due",
                severity: "info",
                title: "Employee Increments Due",
                description: `${incrementDueCount} employee${incrementDueCount > 1 ? "s have" : " has"} an increment due within 30 days or overdue.`,
                count: incrementDueCount,
                route: "/v2/man-power/all",
                routeLabel: "View Employees",
                items: incrementDueSample.map((e) => ({
                    id: e.employeeCode,
                    primary: `${e.employeeName} (${e.employeeCode})`,
                    secondary: `${e.employeeDesignation || "Engineer"} — Current Salary: ₹${e.salary ?? "N/A"}`,
                    date: e.incrementDueDate,
                    link: `/v2/man-power/info?code=${encodeURIComponent(e.employeeCode)}`,
                    linkLabel: "Full Profile",
                    meta: {
                        employeeCode: e.employeeCode,
                        employeeName: e.employeeName,
                        employeeDesignation: e.employeeDesignation,
                        salary: e.salary,
                        incrementDueDate: e.incrementDueDate,
                    },
                })),
            });
        }

        if (expiringAmcCount > 0) {
            alerts.push({
                id: "amc-expiring",
                severity: "info",
                title: "AMC / Warranty Expiring Soon",
                description: `${expiringAmcCount} stock item${expiringAmcCount > 1 ? "s have" : " has"} AMC/warranty ending in the next 30 days.`,
                count: expiringAmcCount,
                route: "/v2/stock/current",
                routeLabel: "View Current Stock",
                items: expiringAmcSample.map((s) => ({
                    id: s.stockId,
                    primary: `${s.itemName} (#${s.stockId})`,
                    secondary: `Serial: ${s.serialNumber || "N/A"}`,
                    date: s.amcEndDate,
                    link: "/v2/stock/current",
                    linkLabel: "Open Page",
                    meta: {
                        stockId: s.stockId,
                        itemName: s.itemName,
                        serialNumber: s.serialNumber,
                        amcStartDate: s.amcStartDate,
                        amcEndDate: s.amcEndDate,
                    },
                })),
            });
        }

        return res.status(200).json(
            new ApiResponse(
                200,
                {
                    totalCalls,
                    pendingCalls,
                    closedCalls,
                    totalEngineers,
                    activeEngineers,
                    totalStocks,
                    availableStocks,
                    alerts,
                },
                "Dashboard stats retrieved successfully"
            )
        );
    } catch (error) {
        return res.status(500).json(
            new ApiResponse(500, null, error.message || "Error retrieving dashboard stats")
        );
    }
};
