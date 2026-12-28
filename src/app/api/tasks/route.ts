import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import prisma from '@/lib/prisma'
import { recalculateItemProgress } from '@/lib/score'
import { defaultSeriesEnd, occurrences } from '@/lib/recurrence'
import { pushTaskToGoogle } from '@/lib/googleCalendar'

export async function GET(req: Request) {
    try {
        const { userId } = await auth()
        if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { searchParams } = new URL(req.url)
        const dateStr = searchParams.get('date')
        const goalId = searchParams.get('goalId')
        const habit = searchParams.get('habit')

        const where: Record<string, unknown> = { userId }
        if (dateStr) {
            const date = new Date(dateStr)
            date.setHours(0, 0, 0, 0)
            const nextDay = new Date(date)
            nextDay.setDate(nextDay.getDate() + 1)
            where.date = { gte: date, lt: nextDay }
        }
        if (goalId) where.goalId = goalId
        if (habit === 'true') where.isHabit = true

        const tasks = await prisma.task.findMany({
            where,
            orderBy: { startTime: 'asc' },
            include: { goal: true }
        })

        // Deduplicate: if multiple tasks have same title, same date, and same startTime, keep only the first one
        const seen = new Set<string>()
        const deduped: typeof tasks = []
        const deletePromises: Promise<unknown>[] = []
        for (const task of tasks) {
            const dateKey = task.date ? task.date.toISOString().substring(0, 10) : 'null'
            const startKey = task.startTime?.toISOString() || 'null'
            const key = `${task.title}|${dateKey}|${task.goalId}|${startKey}`
            if (!seen.has(key)) {
                seen.add(key)
                deduped.push(task)
            } else {
                // Delete duplicate from DB
                deletePromises.push(prisma.task.delete({ where: { id: task.id } }))
            }
        }

        if (deletePromises.length > 0) {
            await Promise.all(deletePromises)
        }

        return NextResponse.json({ tasks: deduped })
    } catch (error) {
        console.error('Failed to fetch tasks', error)
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
    }
}

export async function POST(req: Request) {
    try {
        const { userId } = await auth()
        if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const body = await req.json()
        const { goalId, title, date, startTime, endTime, estimatedDuration, priority, categoryId, weight, color, reflection, isRecurring, recurrencePattern, recurrenceEnd, isFrog, isHabit, isImportant, reminderMinutes, notifyDeed, endWarnMinutes } = body

        if (!goalId || !title) {
            return NextResponse.json({ error: 'goalId and title are required' }, { status: 400 })
        }

        // Verify the goal belongs to user
        const goal = await prisma.item.findFirst({
            where: { id: goalId, userId },
        })
        if (!goal) {
            return NextResponse.json({ error: 'Goal not found' }, { status: 404 })
        }

        const taskWeight = weight !== undefined ? weight : 10.0

        const taskDate = date ? new Date(date) : null
        // No end given: defaultSeriesEnd decides (stored on every row, so Google's series stops where ours does).
        const seriesEnd = recurrenceEnd ? new Date(recurrenceEnd) : defaultSeriesEnd(taskDate ?? new Date())
        
        const startOffset = (startTime && taskDate) ? new Date(startTime).getTime() - taskDate.getTime() : null;
        const endOffset = (endTime && taskDate) ? new Date(endTime).getTime() - taskDate.getTime() : null;

        const task = await prisma.task.create({
            data: {
                userId,
                goalId,
                categoryId: categoryId || null,
                title,
                weight: taskWeight,
                progress: 0,
                completed: false,
                date: taskDate,
                startTime: startTime ? new Date(startTime) : null,
                endTime: endTime ? new Date(endTime) : null,
                estimatedDuration: estimatedDuration || null,
                priority: priority || null,
                reflection: reflection || null,
                isRecurring: isRecurring || false,
                recurrencePattern: isRecurring ? recurrencePattern : null,
                recurrenceEnd: isRecurring ? seriesEnd : null,
                color: color || null,
                isFrog: isFrog || false,
                isHabit: isHabit || false,
                isImportant: isImportant || false,
                reminderMinutes: isImportant ? (reminderMinutes ?? null) : null,
                notifyDeed: notifyDeed !== undefined ? notifyDeed : true,
                endWarnMinutes: endWarnMinutes ?? 10,
            },
        })

        // If recurring, lay out the later days in one write (requires a base date)
        if (taskDate && isRecurring && recurrencePattern) {
            const later = occurrences(recurrencePattern, taskDate, taskDate, seriesEnd)
            if (later.length > 0) {
                await prisma.task.createMany({
                    data: later.map(day => ({
                        userId,
                        goalId,
                        categoryId: categoryId || null,
                        title,
                        weight: taskWeight,
                        progress: 0,
                        completed: false,
                        date: day,
                        startTime: startOffset !== null ? new Date(day.getTime() + startOffset) : null,
                        endTime: endOffset !== null ? new Date(day.getTime() + endOffset) : null,
                        estimatedDuration: estimatedDuration || null,
                        priority: priority || null,
                        color: color || null,
                        isRecurring: true,
                        recurrencePattern,
                        recurrenceEnd: seriesEnd,
                        isFrog: isFrog || false,
                        isHabit: isHabit || false,
                        isImportant: isImportant || false,
                        reminderMinutes: isImportant ? (reminderMinutes ?? null) : null,
                        notifyDeed: notifyDeed !== undefined ? notifyDeed : true,
                        endWarnMinutes: endWarnMinutes ?? 10,
                    })),
                })
            }
        }

        // Two-way Google Calendar sync — push the origin deed (recurring
        // series publish as one master RRULE event, one-shots as a single
        // event). No-op unless connected in two-way mode; never throws.
        await pushTaskToGoogle(userId, task)

        await recalculateItemProgress(goalId)

        return NextResponse.json({ success: true, task })
    } catch (error) {
        console.error('Failed to create task', error)
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
    }
}
